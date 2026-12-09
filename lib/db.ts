// Database connection: one shared PostgreSQL connection pool for the whole app.
// Plain SQL through the pg package — no ORM. The Models call query(); nothing else should.
//
// The pool is created lazily, on the first query, not when this file is imported, so
// `npm run build` and `docker build` work without a database. It is cached on globalThis so
// Next.js dev hot reloads (and the separate module copies Next.js loads for API routes and
// pages) reuse one pool instead of opening a new one each time.

import { Pool, type QueryResultRow } from "pg";

const globalForDb = globalThis as typeof globalThis & { pgPool?: Pool };

// SSL to the database (Week 12, going live). Local Docker has no SSL; a hosted database (Render's
// external URL, most clouds) needs it. Decided by the URL's sslmode or by DATABASE_SSL:
//   sslmode=require / prefer, or DATABASE_SSL=true   → encrypted, certificate not checked (libpq's "require")
//   sslmode=verify-ca / verify-full, or DATABASE_SSL=verify → encrypted, certificate checked
//   nothing, sslmode=disable or DATABASE_SSL=false   → no SSL (local Docker, Render's internal URL)
// sslmode is taken out of the URL and given to pg as `ssl` (pg would otherwise read it its own way).
// The same rule is in scripts/lib/database.mjs (the migrations and seeds), so both connect alike.
export function connectionOptions(url: string): { connectionString: string; ssl?: { rejectUnauthorized: boolean } } {
  let mode = (process.env.DATABASE_SSL ?? "").trim().toLowerCase();
  let connectionString = url;
  try {
    const parsed = new URL(url);
    const sslmode = parsed.searchParams.get("sslmode");
    if (sslmode !== null) {
      parsed.searchParams.delete("sslmode");
      connectionString = parsed.toString();
      if (mode === "") mode = sslmode.toLowerCase();
    }
  } catch {
    // not a URL: pg reports it on connect
  }
  if (["true", "1", "require", "prefer"].includes(mode)) return { connectionString, ssl: { rejectUnauthorized: false } };
  if (["verify", "verify-ca", "verify-full"].includes(mode)) return { connectionString, ssl: { rejectUnauthorized: true } };
  return { connectionString };
}

// Returns the shared pool, creating it on first use from DATABASE_URL.
function getPool(): Pool {
  if (globalForDb.pgPool) return globalForDb.pgPool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    // Never include the connection string itself: it contains the password
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env (or set DATABASE_URL) so the app can reach PostgreSQL.",
    );
  }

  // A connection attempt gives up after 5 seconds (then the error handler answers 503), so a
  // database that doesn't answer can't hang a request — or the health check — forever
  const pool = new Pool({ ...connectionOptions(connectionString), connectionTimeoutMillis: 5_000 });
  // An idle connection that breaks (e.g. the database restarts) must not crash the app
  pool.on("error", (error) => {
    console.error("PostgreSQL pool error:", error.message);
  });
  globalForDb.pgPool = pool;
  return pool;
}

// Runs one parameterized SQL query and returns its rows.
// Always pass user input in `params` ($1, $2, …), never inside `text`.
export async function query<Row extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<Row[]> {
  const result = await getPool().query<Row>(text, params);
  return result.rows;
}

// Runs several queries in ONE transaction on one connection (BEGIN … COMMIT), e.g. a rule that must
// read and write without another request changing the rows in between (the last admin can't be
// removed — lib/models/user.ts). `run` works like query(). On any error everything is rolled back and
// the error is thrown on, unchanged (the error handler middleware answers it).
export async function transaction<T>(
  work: (run: <Row extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]) => Promise<Row[]>) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await work(async (text, params = []) => (await client.query(text, params)).rows);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined); // the connection may already be broken
    throw error;
  } finally {
    client.release();
  }
}
