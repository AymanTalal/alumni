// The account emails — "Prove your email" and "Reset your password" — shared by the page controllers
// and the API controllers (like databaseErrors.ts). It makes the token (lib/auth/emailTokens.ts),
// writes the email in the BRAND.md voice with the link APP_URL/verify-email?token=… or
// APP_URL/reset-password?token=…, and sends it through the mail service (sendMail) — the ONLY code
// that talks to the mail server. When the mail server is down, the result says so; nothing is undone
// (a sign-up stays saved).
//
// Limits: "send the link again" and "forgot password" at most 3 times per email per 15 minutes
// (lib/auth/rateLimit.ts, in memory). Never logs or returns a token, a password or a full address.
//
// Results are plain objects; each caller turns them into a page message or a JSON answer.

import * as EmailTokens from "@/lib/auth/emailTokens";
import { takeTry } from "@/lib/auth/rateLimit";
import * as UserModel from "@/lib/models/user";
import { sendMail } from "@/lib/services/mailService";

export const LINK_LIMIT = 3;
export const LINK_WINDOW_MS = 15 * 60 * 1000;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The page and API messages, written once (BRAND.md voice)
export const MESSAGES = {
  verifySent: "We sent a new link. Check your inbox, and your spam folder too.",
  verifyNothingToDo: "If an account for this email still needs verifying, we sent a new link.",
  linkNotSent: "We couldn't send the link. Please try again in a few minutes.",
  forgotDone: "If an account exists for this email, we sent a link.",
  emailInvalid: "Enter a valid email address, like name@example.com.",
  emailMissing: "Enter your email address.",
  limited: (minutes: number) =>
    `You've asked for a link ${LINK_LIMIT} times in the last 15 minutes. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
};

// Our site's address, for the link (APP_URL in .env), without a trailing slash; null when not set
function appUrl(): string | null {
  const value = (process.env.APP_URL ?? "").trim().replace(/\/+$/, "");
  return /^https?:\/\/\S+$/.test(value) ? value : null;
}

// HTML-escapes a value we put into the email (the person's name)
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

type Recipient = { id: number; name: string; email: string };

// Writes one email (plain text + simple HTML) and sends it. { sent } only — never the token.
async function sendLinkEmail(user: Recipient, purpose: EmailTokens.TokenPurpose): Promise<{ sent: boolean }> {
  const base = appUrl();
  if (!base) {
    console.error("accountEmails: APP_URL is not set in .env, so the link can't be written");
    return { sent: false };
  }
  const token = await EmailTokens.issueToken(user.id, purpose);
  const verify = purpose === "verify_email";
  const link = `${base}/${verify ? "verify-email" : "reset-password"}?token=${token}`;
  const subject = verify ? "Verify your email for IU Alumni" : "Reset your IU Alumni password";
  const lines = verify
    ? [
        `Hello ${user.name},`,
        "Thank you for joining IU Alumni. Please verify your email by opening this link:",
        link,
        "The link works once and is valid for 24 hours. After that, you can log in.",
        "If you didn't create this account, you can ignore this email.",
      ]
    : [
        `Hello ${user.name},`,
        "We got a request to reset the password of your IU Alumni account. To choose a new password, open this link:",
        link,
        "The link works once and is valid for 1 hour.",
        "If you didn't ask for this, you can ignore this email. Your password stays the same.",
      ];
  const signature = "Every IU graduate, one step away.\nIU Alumni · İstanbul Üniversitesi";
  const text = `${lines.join("\n\n")}\n\n${signature}`;
  const button = verify ? "Verify my email" : "Choose a new password";
  const html =
    `<p>Hello ${escapeHtml(user.name)},</p>` +
    `<p>${escapeHtml(lines[1])}</p>` +
    `<p><a href="${link}" style="display:inline-block;padding:10px 18px;background:#00733e;color:#ffffff;border-radius:10px;text-decoration:none;font-weight:600">${button}</a></p>` +
    `<p style="font-size:13px;color:#555">Or copy this link into your browser:<br>${link}</p>` +
    `<p>${escapeHtml(lines[3])}</p><p>${escapeHtml(lines[4])}</p>` +
    `<p>Every IU graduate, one step away.<br>IU Alumni · İstanbul Üniversitesi</p>`;

  const result = await sendMail(user.email, subject, text, html);
  if (!result.sent) console.error(`accountEmails: the ${verify ? "verification" : "reset"} email for user #${user.id} was not sent`);
  return { sent: result.sent };
}

// After a sign-up: the verification email. The account is saved whatever happens here.
export const sendVerificationEmail = (user: Recipient) => sendLinkEmail(user, "verify_email");

// The email typed into a form, checked; or the message for the field
function checkEmail(input: unknown): { email: string } | { field: string } {
  const email = typeof input === "string" ? input.trim().toLowerCase() : "";
  if (email === "") return { field: MESSAGES.emailMissing };
  if (email.length > UserModel.EMAIL_MAX || !EMAIL_PATTERN.test(email)) return { field: MESSAGES.emailInvalid };
  return { email };
}

export type LinkRequestResult =
  | { field: string } // the email field is wrong
  | { limited: number } // too many tries: minutes to wait
  | { message: string; sent: boolean | null }; // done: sent = false only when a real send failed

// "Send the link again": a new verification link for an account that isn't verified yet. For an
// unknown or already verified email the answer is the same as for a sent one, so it doesn't tell who
// has an account — except when the mail server is down, which the person needs to know.
export async function resendVerification(input: unknown): Promise<LinkRequestResult> {
  const checked = checkEmail(input);
  if ("field" in checked) return checked;
  const limit = takeTry("resend-verification", checked.email, LINK_LIMIT, LINK_WINDOW_MS);
  if (!limit.allowed) return { limited: limit.retryMinutes };

  const user = await UserModel.findByEmail(checked.email);
  if (!user || user.emailVerified) return { message: MESSAGES.verifyNothingToDo, sent: null };
  const { sent } = await sendLinkEmail(user, "verify_email");
  return sent ? { message: MESSAGES.verifySent, sent } : { message: MESSAGES.linkNotSent, sent };
}

// "Forgot your password?": ALWAYS the same answer, whether the email has an account or not (and
// whether the mail server answered), so the form can't be used to find out who has an account.
export async function forgotPassword(input: unknown): Promise<LinkRequestResult> {
  const checked = checkEmail(input);
  if ("field" in checked) return checked;
  const limit = takeTry("forgot-password", checked.email, LINK_LIMIT, LINK_WINDOW_MS);
  if (!limit.allowed) return { limited: limit.retryMinutes };

  const user = await UserModel.findByEmail(checked.email);
  if (user) await sendLinkEmail(user, "reset_password");
  return { message: MESSAGES.forgotDone, sent: null };
}

// The verification link (/verify-email?token=…)
export const verifyEmail = (token: unknown) => EmailTokens.consumeVerifyToken(token);

// Is a reset link still good? (the page asks before showing the form)
export const checkResetLink = (token: unknown) => EmailTokens.checkToken(token, "reset_password");

export type ResetResult =
  | { fields: Record<string, string> }
  | { link: "invalid" | "used" | "expired" }
  | { changed: true };

// The reset form: the new password (sign-up rules, typed twice), then the link is used — in that
// order, so a typo doesn't use up the link.
export async function resetPassword(token: unknown, password: unknown, confirmPassword: unknown): Promise<ResetResult> {
  const fields = UserModel.validateNewPassword(password, confirmPassword);
  if (Object.keys(fields).length > 0) return { fields };
  const check = await EmailTokens.checkToken(token, "reset_password");
  if (check.status !== "valid") return { link: check.status };
  const used = await EmailTokens.consumeResetToken(token, await UserModel.hashPassword(password as string));
  return used.status === "valid" ? { changed: true } : { link: used.status };
}

// What a link that doesn't work says (pages)
export function linkProblem(status: "invalid" | "used" | "expired", purpose: EmailTokens.TokenPurpose): string {
  const what = purpose === "verify_email" ? "verification link" : "reset link";
  if (status === "used") return `This ${what} has already been used.`;
  if (status === "expired") return `This ${what} has expired.`;
  return `This ${what} is not valid. It may be incomplete, or a newer link replaced it.`;
}
