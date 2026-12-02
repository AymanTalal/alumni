// Auth Controller for the page (view) side: the /login page, logging out, and who is logged in
// (for the site header). Calls the User Model (verifyLogin) and the token helper; the login cookie
// itself is set by the Server Action (app/login/actions.ts) through lib/auth/session.ts.
// Plain arguments in, plain results out — messages in the BRAND.md voice.

import { getCurrentUser } from "@/lib/auth/session";
import { signToken } from "@/lib/auth/token";
import * as UserModel from "@/lib/models/user";
import { clientMessageFor, PAGE_ERROR } from "./databaseErrors";

export const LOGIN_FAILED = "The email or password is not correct.";
export const EMAIL_NOT_VERIFIED = "Please verify your email first. We sent you a link when you signed up.";

export type LoginFieldErrors = { email?: string; password?: string };
export type LoginPageResult =
  | { token: string; account: UserModel.Account }
  | { fields: LoginFieldErrors }
  | { error: string; unverified?: boolean };

// Checks the email and password. A failed login gets ONE message, whatever the reason (unknown
// email, wrong password, no password yet), so the page never tells which emails exist.
export async function login(email: string, password: string): Promise<LoginPageResult> {
  const fields: LoginFieldErrors = {};
  if (email.trim() === "") fields.email = "Enter your email address.";
  if (password === "") fields.password = "Enter your password.";
  if (Object.keys(fields).length > 0) return { fields };

  let account: Awaited<ReturnType<typeof UserModel.verifyLogin>>;
  try {
    account = await UserModel.verifyLogin(email, password);
  } catch (error) {
    clientMessageFor(error); // logs it on the server
    return { error: PAGE_ERROR };
  }
  if (!account) return { error: LOGIN_FAILED };
  // Only now (the password was right): an email that isn't verified yet can't log in
  if (!account.emailVerified) return { error: EMAIL_NOT_VERIFIED, unverified: true };

  // A missing JWT_SECRET throws here on purpose: the error page shows, and the server log says why
  const { id, name, role } = account;
  return { token: await signToken(account), account: { id, name, role } };
}

// Where to go after logging in: the ?next= path when it is a safe path ON THIS SITE, otherwise
// the homepage. Safe = starts with ONE "/" ("/jobs", "/users/3?tab=x"); "//evil.example" or
// "/\evil.example" (which browsers treat as another site), full URLs, backslashes and control
// characters are refused. /login itself goes home too, so nobody lands on the form again.
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string" || next.length > 2048) return "/";
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/";
  if ([...next].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) return "/";
  if (next === "/login" || next.startsWith("/login?") || next.startsWith("/login/")) return "/";
  return next;
}

// The logged-in user for the site header, or null (a guest)
export const currentUser = getCurrentUser;
