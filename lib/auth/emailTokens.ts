// The links we email (verify an email, reset a password) — THE ONE PLACE that makes and hashes their
// tokens (ddd.md, "Email verification and password reset"):
//   - a token is 32 random bytes (crypto.randomBytes), written as base64url (43 characters)
//   - it exists ONLY in the email's link; the database keeps only its SHA-256 hash
//     (lib/models/emailToken.ts), so a copy of the table can't verify or reset anyone
//   - verify: valid 24 hours; reset: valid 1 hour; one use
//   - a new token of the same purpose cancels the user's older unused ones
// Never log or return a token: the caller puts it in the link and forgets it.

import { createHash, randomBytes } from "node:crypto";
import * as EmailTokenModel from "@/lib/models/emailToken";
import type { TokenCheck, TokenPurpose } from "@/lib/models/emailToken";

export type { TokenCheck, TokenPurpose };

export const TOKEN_MINUTES: Record<TokenPurpose, number> = {
  verify_email: 24 * 60,
  reset_password: 60,
};

// The shape of a token we made: 32 bytes in base64url. Anything else can't be ours, so it is
// answered "not valid" without asking the database.
const TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/;

function hashOf(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

// A new token for this user and purpose (the older unused ones are cancelled). Returns the plain
// token, for the link only.
export async function issueToken(userId: number, purpose: TokenPurpose): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await EmailTokenModel.replaceToken(userId, purpose, hashOf(token), TOKEN_MINUTES[purpose]);
  return token;
}

// Is this link still good? (reads only)
export async function checkToken(token: unknown, purpose: TokenPurpose): Promise<TokenCheck> {
  if (typeof token !== "string" || !TOKEN_SHAPE.test(token)) return { status: "invalid" };
  return EmailTokenModel.checkToken(hashOf(token), purpose);
}

// Uses a verification link: the email becomes verified, the token is used up
export async function consumeVerifyToken(token: unknown): Promise<TokenCheck> {
  if (typeof token !== "string" || !TOKEN_SHAPE.test(token)) return { status: "invalid" };
  return EmailTokenModel.consumeVerifyToken(hashOf(token));
}

// Uses a reset link with an already-hashed new password (the password rules are checked first)
export async function consumeResetToken(token: unknown, passwordHash: string): Promise<TokenCheck> {
  if (typeof token !== "string" || !TOKEN_SHAPE.test(token)) return { status: "invalid" };
  return EmailTokenModel.consumeResetToken(hashOf(token), passwordHash);
}
