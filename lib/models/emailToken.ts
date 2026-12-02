// EmailToken Model: the email_tokens table (migration 009) — one row per link we email, to verify an
// email address or to reset a password. Plain, parameterized SQL through lib/db.ts. No HTTP or
// Next.js code, and NO plain tokens: every function takes the token's SHA-256 hash (made in
// lib/auth/emailTokens.ts, the one place that makes and hashes tokens). The rules (ddd.md, "Email
// verification and password reset"):
//   - one use: used_at is set when the link is used, and a used link never works again
//   - a new token of the same purpose cancels (deletes) the user's older unused ones
//   - a token is checked and used inside ONE transaction that locks its row, so two clicks at the
//     same moment can't both use it

import { query, transaction } from "@/lib/db";

export type TokenPurpose = "verify_email" | "reset_password";

// What a link is worth: valid (with its user), or why not
export type TokenCheck = { status: "valid"; userId: number } | { status: "invalid" | "used" | "expired" };

type TokenRow = { id: string; user_id: string; used_at: Date | null; expired: boolean };

function statusOf(row: TokenRow | undefined): TokenCheck {
  if (!row) return { status: "invalid" };
  if (row.used_at !== null) return { status: "used" };
  if (row.expired) return { status: "expired" };
  return { status: "valid", userId: Number(row.user_id) };
}

const SELECT_TOKEN = `SELECT id, user_id, used_at, expires_at <= now() AS expired
                        FROM email_tokens
                       WHERE token_hash = $1 AND purpose = $2`;

// Stores a new token (its hash) for this user and purpose, valid for `minutes`, and deletes the
// user's older UNUSED tokens of the same purpose (used ones stay, so an old link says "already used").
export async function replaceToken(userId: number, purpose: TokenPurpose, tokenHash: string, minutes: number): Promise<void> {
  await transaction(async (run) => {
    await run("DELETE FROM email_tokens WHERE user_id = $1 AND purpose = $2 AND used_at IS NULL", [userId, purpose]);
    await run(
      `INSERT INTO email_tokens (user_id, purpose, token_hash, expires_at)
       VALUES ($1, $2, $3, now() + make_interval(mins => $4))`,
      [userId, purpose, tokenHash, minutes],
    );
  });
}

// Is this link still good? Reads only (the reset page asks before showing its form).
export async function checkToken(tokenHash: string, purpose: TokenPurpose): Promise<TokenCheck> {
  const [row] = await query<TokenRow>(SELECT_TOKEN, [tokenHash, purpose]);
  return statusOf(row);
}

// Uses a verification link: marks the token used and the user's email verified (the first verified
// date is kept), in one transaction.
export async function consumeVerifyToken(tokenHash: string): Promise<TokenCheck> {
  return transaction(async (run) => {
    const [row] = await run<TokenRow>(`${SELECT_TOKEN} FOR UPDATE`, [tokenHash, "verify_email"]);
    const check = statusOf(row);
    if (check.status !== "valid") return check;
    await run("UPDATE email_tokens SET used_at = now() WHERE id = $1", [row.id]);
    await run(
      "UPDATE users SET email_verified_at = coalesce(email_verified_at, now()), updated_at = now() WHERE id = $1",
      [check.userId],
    );
    return check;
  });
}

// Uses a reset link: marks the token used, stores the new password hash, marks the email verified
// (the reset link proves the person reads that inbox) and deletes every other unused reset token of
// that user — all in one transaction.
export async function consumeResetToken(tokenHash: string, passwordHash: string): Promise<TokenCheck> {
  return transaction(async (run) => {
    const [row] = await run<TokenRow>(`${SELECT_TOKEN} FOR UPDATE`, [tokenHash, "reset_password"]);
    const check = statusOf(row);
    if (check.status !== "valid") return check;
    await run("UPDATE email_tokens SET used_at = now() WHERE id = $1", [row.id]);
    await run(
      `UPDATE users
          SET password_hash = $2, email_verified_at = coalesce(email_verified_at, now()), updated_at = now()
        WHERE id = $1`,
      [check.userId, passwordHash],
    );
    await run(
      "DELETE FROM email_tokens WHERE user_id = $1 AND purpose = 'reset_password' AND used_at IS NULL",
      [check.userId],
    );
    return check;
  });
}
