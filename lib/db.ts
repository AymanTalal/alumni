// Database connection: one shared PostgreSQL connection pool for the whole app.
// Plain SQL through the pg package — no ORM. The Models call query(); nothing else should.
//
// The pool is created lazily, on the first query, not when this file is imported, so
// `npm run build` and `docker build` work without a database. It is cached on globalThis so
// Next.js dev hot reloads (and the separate module copies Next.js loads for API routes and
// pages) reuse one pool instead of opening a new one each time.

import { Pool, type QueryResultRow } from "pg";

const globalForDb = globalThis as typeof globalThis & { pgPool?: Pool };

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

  const pool = new Pool({ connectionString });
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
