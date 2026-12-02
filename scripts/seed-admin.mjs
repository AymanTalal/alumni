// Make an admin: the first admin of a database (ddd.md, "Roles" → the first admin, question 39).
//
//   node scripts/seed-admin.mjs     (npm run seed:admin)
//   docker compose --profile seed run --rm seed-admin
//
// Reads ADMIN_EMAIL and ADMIN_PASSWORD (and an optional ADMIN_NAME) from the environment — from .env
// when you run it on your machine (.env is never committed; .env.example has placeholders only).
//   - a user with that email exists → promoted to admin; ADMIN_PASSWORD, if given, becomes their password
//   - no user with that email        → a new account is created as admin (ADMIN_PASSWORD is required)
// Safe to run again: an admin stays an admin, and the password is only written when it differs from the
// stored one, so a second run changes nothing. It NEVER prints the password, and refuses an empty,
// short or placeholder password. Unlike the normal seed, it also runs in production (a production
// database needs its first admin too). Plain SQL with parameters, in one transaction.

import bcrypt from "bcryptjs";
import { connect, fail, getDatabaseUrl } from "./lib/database.mjs";

const BCRYPT_COST = 12; // the same as the User Model (lib/models/user.ts)
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// The placeholders in .env.example start like this: they are public, so they are never accepted
const PLACEHOLDER = /^(change-?me|replace-?with|your-|placeholder|example)/i;

// The password rules of sign-up (lib/models/user.ts), plus "not a placeholder". Returns a reason, or null.
function passwordProblem(password) {
  if (password.length < 8) return "is shorter than 8 characters";
  if (!/\p{L}/u.test(password) || !/\p{N}/u.test(password)) return "needs at least one letter and one number";
  if (Buffer.byteLength(password, "utf8") > 72) return "is longer than 72 bytes";
  if (PLACEHOLDER.test(password)) return "is still the placeholder from .env.example";
  return null;
}

async function main() {
  const url = getDatabaseUrl("npm run seed:admin"); // also loads a local .env file
  const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  const name = (process.env.ADMIN_NAME ?? "").trim() || "Administrator";

  if (!email) fail("ADMIN_EMAIL is not set. Add ADMIN_EMAIL=you@example.com to .env (see .env.example).");
  if (!EMAIL_PATTERN.test(email) || PLACEHOLDER.test(email)) {
    fail("ADMIN_EMAIL is not a real email address (or is still the placeholder from .env.example).");
  }
  if (password !== "") {
    const problem = passwordProblem(password);
    if (problem) fail(`ADMIN_PASSWORD ${problem}. Choose a real password in .env (it is never printed).`);
  }

  const client = await connect(url);
  try {
    const { rows: tables } = await client.query(
      "SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'email_verified_at'",
    );
    if (tables.length === 0) fail("The users table is not up to date (no email_verified_at column yet). Run the migrations first: npm run migrate");

    await client.query("BEGIN");
    try {
      // FOR UPDATE: two runs at the same moment can't both create the account
      const { rows } = await client.query(
        "SELECT id, role, password_hash, email_verified_at FROM users WHERE lower(email) = $1 AND btrim(email) <> '' FOR UPDATE",
        [email],
      );
      const changes = [];

      if (rows.length === 0) {
        if (password === "") fail("No account uses ADMIN_EMAIL yet, so ADMIN_PASSWORD is needed to create it.");
        const hash = await bcrypt.hash(password, BCRYPT_COST);
        await client.query(
          "INSERT INTO users (name, email, role, password_hash, email_verified_at) VALUES ($1, $2, 'admin', $3, now())",
          [name, email, hash],
        );
        changes.push("created the account as admin");
      } else {
        const user = rows[0];
        // The admin's own email counts as verified (migration 009), so they can always log in
        if (user.email_verified_at === null) {
          await client.query("UPDATE users SET email_verified_at = now(), updated_at = now() WHERE id = $1", [user.id]);
          changes.push("email marked verified");
        }
        if (user.role !== "admin") {
          await client.query("UPDATE users SET role = 'admin', updated_at = now() WHERE id = $1", [user.id]);
          changes.push("promoted to admin");
        }
        // Only write the password when it differs from the stored one: a second run changes nothing
        if (password !== "" && !(user.password_hash && (await bcrypt.compare(password, user.password_hash)))) {
          const hash = await bcrypt.hash(password, BCRYPT_COST);
          await client.query("UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1", [user.id, hash]);
          changes.push("password set from ADMIN_PASSWORD");
        }
      }

      await client.query("COMMIT");
      console.log(
        changes.length > 0
          ? `✔ ${email}: ${changes.join(", ")}.`
          : `✔ ${email} is already an admin${password ? " with that password" : ""}. Nothing changed.`,
      );
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  } catch (error) {
    fail(`seed:admin failed, nothing was changed: ${error.message}`);
  } finally {
    await client.end();
  }
}

main();
