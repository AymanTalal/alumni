// Login tokens: sign and verify, in one place (ddd.md, "Login and token").
// A JWT (header.payload.signature) signed with HS256 and the JWT_SECRET from .env, through the
// jose library (it works in every Next.js runtime). The payload holds ONLY:
//   sub  the user's id (as text, as the JWT standard asks)
//   role the user's role when the token was made — for the client only (which buttons to show);
//        the server reads the role from the database (ddd.md, question 43)
//   iat, exp  when it was made, and when it expires (1 day later)
// No email, no name, no password hash: anyone holding a token can read its payload (it is only
// encoded, not encrypted); the signature only stops it being changed.
// No HTTP or Next.js code here.

import { errors, jwtVerify, SignJWT } from "jose";
import type { Role } from "@/lib/models/user";

// How long a token (and the login cookie) lasts: 1 day (ddd.md, question 42)
export const TOKEN_LIFETIME_SECONDS = 60 * 60 * 24;

// The name of the cookie the pages keep the token in
export const TOKEN_COOKIE = "auth_token";

const ALGORITHM = "HS256";
const SECRET_MIN_LENGTH = 32;
// The placeholder in .env.example starts with this: it is public, so it must never sign a token
const PLACEHOLDER_PREFIX = "replace-with-";

// The secret as bytes. A missing or short JWT_SECRET is a setup mistake: fail with a clear message
// (the error handler logs it, the client gets 500) instead of signing with an empty secret.
function secretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  const problem = !secret
    ? "not set"
    : secret.trim().length < SECRET_MIN_LENGTH
      ? `shorter than ${SECRET_MIN_LENGTH} characters`
      : secret.startsWith(PLACEHOLDER_PREFIX)
        ? "still the placeholder from .env.example"
        : null;
  if (problem) {
    throw new Error(
      `JWT_SECRET is ${problem}. ` +
        "Add a long random value to .env (see .env.example), e.g. the output of: openssl rand -base64 48",
    );
  }
  return new TextEncoder().encode(secret);
}

// A new token for this user, valid for 1 day
export async function signToken(user: { id: number; role: Role }): Promise<string> {
  const key = secretKey();
  return new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: ALGORITHM, typ: "JWT" })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime(`${TOKEN_LIFETIME_SECONDS}s`)
    .sign(key);
}

// The user id inside a valid token, or null for anything else: a broken or changed token, a wrong
// algorithm, an expired token, or a subject that isn't a user id. (A missing JWT_SECRET still
// throws: that is the server's problem, not the token's.)
export async function verifyToken(token: string): Promise<{ id: number } | null> {
  const key = secretKey();
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: [ALGORITHM] });
    const id = Number(payload.sub);
    return typeof payload.sub === "string" && /^\d+$/.test(payload.sub) && Number.isSafeInteger(id) && id > 0
      ? { id }
      : null;
  } catch (error) {
    if (error instanceof errors.JOSEError) return null; // expired, bad signature, malformed, …
    throw error;
  }
}
