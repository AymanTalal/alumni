// Auth Controller for the JSON API side: POST /api/login and GET /api/me.
// Reads the request, calls the User Model (verifyLogin, getAccountById) and the token helper
// (lib/auth/token.ts), and builds the answer. Unexpected errors (the database is down, JWT_SECRET is
// missing) are not caught here: the error handler middleware answers them (503 / 500).
// Never logs or returns the password, the hash or the token's secret.

import { NextResponse } from "next/server";
import { requestUser } from "@/lib/auth/requestUser";
import { signToken } from "@/lib/auth/token";
import { CAPTCHA_FIELD, ipOf } from "@/lib/captcha";
import { captchaFailed } from "@/lib/http/captchaFailed";
import { emailNotVerified } from "@/lib/http/forbidden";
import { invalidLogin, loginRequired } from "@/lib/http/unauthorized";
import { validationFailed } from "@/lib/http/validationFailed";
import * as UserModel from "@/lib/models/user";
import { verify } from "@/lib/services/captchaService";

const NOT_JSON = "Request body must be JSON";

// POST /api/login { email, password } (JSON):
//   200 { token }                                — a JWT, valid for 1 day
//   400 { error: "validation failed", fields }   — a missing (or non-text) email or password
//   400 { error: "Request body must be JSON" }
//   400 { error: "captcha failed" }              — captcha configured, and captchaToken missing or refused
//   401 { error: "invalid email or password" }   — the same for every failed login
//   403 { error: "email not verified" }          — ONLY after the password was right (migration 009)
export const login = async (request: Request) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: NOT_JSON }, { status: 400 });
  }
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: NOT_JSON }, { status: 400 });
  }

  // The bot check (Cloudflare Turnstile) before the password is looked at
  if (!(await verify((body as Record<string, unknown>)[CAPTCHA_FIELD], ipOf(request))).ok) return captchaFailed();

  const { email, password } = body as { email?: unknown; password?: unknown };
  const fields: Record<string, string> = {};
  if (typeof email !== "string" || email.trim() === "") fields.email = "Enter your email address.";
  if (typeof password !== "string" || password === "") fields.password = "Enter your password.";
  if (Object.keys(fields).length > 0) return validationFailed(fields);

  const account = await UserModel.verifyLogin(email as string, password as string);
  if (!account) return invalidLogin();
  if (!account.emailVerified) return emailNotVerified();

  return NextResponse.json({ token: await signToken(account) });
};

// GET /api/me (logged in — the auth middleware checks the card first):
//   200 { id, name, role } — the user the auth middleware loaded, with the role from the DATABASE
//   401 { error: "login required" } — no token, a broken or expired token, or a deleted user (answered
//       by the auth middleware before this function runs)
export const me = async (request: Request) => {
  const account = requestUser(request);
  if (!account) return loginRequired(); // the route's auth step already answered this; never reached
  return NextResponse.json(account);
};
