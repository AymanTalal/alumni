// Account email Controller for the page side: "Send the link again" (/register/done, /login,
// /verify-email), /verify-email, /forgot-password and /reset-password. It calls accountEmails.ts
// (tokens + the mail service) and turns the results into what the forms show, in the BRAND.md voice.
// A database error becomes the friendly page message (logged on the server).

import { clientMessageFor, PAGE_ERROR } from "./databaseErrors";
import * as AccountEmails from "./accountEmails";

export type LinkFormResult = { field?: string; error?: string; message?: string };

async function friendly<T>(work: () => Promise<T>): Promise<T | { error: string }> {
  try {
    return await work();
  } catch (error) {
    clientMessageFor(error); // logs it on the server
    return { error: PAGE_ERROR };
  }
}

function toForm(result: AccountEmails.LinkRequestResult | { error: string }): LinkFormResult {
  if ("error" in result) return { error: result.error };
  if ("field" in result) return { field: result.field };
  if ("limited" in result) return { error: AccountEmails.MESSAGES.limited(result.limited) };
  return result.sent === false ? { error: result.message } : { message: result.message };
}

export const resendVerification = async (email: string) => toForm(await friendly(() => AccountEmails.resendVerification(email)));

export const forgotPassword = async (email: string) => toForm(await friendly(() => AccountEmails.forgotPassword(email)));

// /verify-email?token=…: verifies, or says why the link doesn't work
export async function verifyEmail(token: unknown): Promise<{ verified: true } | { problem: string } | { error: string }> {
  const result = await friendly(() => AccountEmails.verifyEmail(token));
  if ("error" in result) return result;
  return result.status === "valid" ? { verified: true } : { problem: AccountEmails.linkProblem(result.status, "verify_email") };
}

// /reset-password?token=…: may the form be shown?
export async function checkResetLink(token: unknown): Promise<{ ok: true } | { problem: string } | { error: string }> {
  const result = await friendly(() => AccountEmails.checkResetLink(token));
  if ("error" in result) return result;
  return result.status === "valid" ? { ok: true } : { problem: AccountEmails.linkProblem(result.status, "reset_password") };
}

export async function resetPassword(
  token: string,
  password: string,
  confirmPassword: string,
): Promise<{ changed: true } | { fields: Record<string, string> } | { problem: string } | { error: string }> {
  const result = await friendly(() => AccountEmails.resetPassword(token, password, confirmPassword));
  if ("link" in result) return { problem: AccountEmails.linkProblem(result.link, "reset_password") };
  return result;
}
