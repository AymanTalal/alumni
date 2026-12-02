// Account email Controller for the JSON API side: POST /api/verify-email/resend,
// POST /api/forgot-password and POST /api/reset-password (public). Reads the JSON body, calls
// accountEmails.ts (tokens + the mail service) and builds the answer. Unexpected errors (the database
// is down) go to the error handler middleware (503 / 500). Never returns or logs a token or password.

import { NextResponse } from "next/server";
import { CAPTCHA_FIELD, ipOf } from "@/lib/captcha";
import { captchaFailed } from "@/lib/http/captchaFailed";
import { tooManyRequests } from "@/lib/http/tooManyRequests";
import { verify } from "@/lib/services/captchaService";
import { validationFailed } from "@/lib/http/validationFailed";
import * as AccountEmails from "./accountEmails";

const NOT_JSON = "Request body must be JSON";

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return body !== null && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function linkAnswer(result: AccountEmails.LinkRequestResult) {
  if ("field" in result) return validationFailed({ email: result.field });
  if ("limited" in result) return tooManyRequests(result.limited);
  // the mail server didn't take the email: 503, with our own short reason
  if (result.sent === false) return NextResponse.json({ error: "email not sent", reason: result.message }, { status: 503 });
  return NextResponse.json({ message: result.message });
}

// POST /api/verify-email/resend { email }:
//   200 { message } — the same for an unknown or already verified email
//   400 validation failed · 429 too many requests (3 per email per 15 minutes)
//   503 { error: "email not sent", reason } — the account needs verifying but the mail server didn't answer
export const resendVerification = async (request: Request) => {
  const body = await readJson(request);
  if (!body) return NextResponse.json({ error: NOT_JSON }, { status: 400 });
  return linkAnswer(await AccountEmails.resendVerification(body.email));
};

// POST /api/forgot-password { email }:
//   200 { message: "If an account exists for this email, we sent a link." } — ALWAYS, for any email
//   400 validation failed · 400 { error: "captcha failed" } (captcha configured) · 429 too many requests
export const forgotPassword = async (request: Request) => {
  const body = await readJson(request);
  if (!body) return NextResponse.json({ error: NOT_JSON }, { status: 400 });
  if (!(await verify(body[CAPTCHA_FIELD], ipOf(request))).ok) return captchaFailed();
  return linkAnswer(await AccountEmails.forgotPassword(body.email));
};

// POST /api/reset-password { token, password, confirmPassword }:
//   200 { message } — the password is changed, the link used, the email verified
//   400 { error: "validation failed", fields } — the sign-up password rules
//   400 { error: "invalid token", reason: "not valid" | "already used" | "expired" }
export const resetPassword = async (request: Request) => {
  const body = await readJson(request);
  if (!body) return NextResponse.json({ error: NOT_JSON }, { status: 400 });
  const result = await AccountEmails.resetPassword(body.token, body.password, body.confirmPassword);
  if ("fields" in result) return validationFailed(result.fields);
  if ("link" in result) {
    const reason = result.link === "used" ? "already used" : result.link === "expired" ? "expired" : "not valid";
    return NextResponse.json({ error: "invalid token", reason }, { status: 400 });
  }
  return NextResponse.json({ message: "Your password was changed. You can log in now." });
};
