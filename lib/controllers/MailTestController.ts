// Mail test Controller for the page side: the admin panel's Mail page (/admin/mail). It asks the mail
// service (lib/services/mailService.ts) — never a mail server — for the connection status and to send
// the test email (lib/services/testEmail.ts, the same one as `npm run mail:test`). Every function
// takes the logged-in admin (`viewer`); the page and the Server Action check the admin role first
// (requireAdmin), and this file checks it again (lib/auth/permissions.ts).
//
// Limit: at most TEST_LIMIT test emails per admin per TEST_WINDOW_MS. The counter lives in this
// server process's memory: it starts again when the app restarts, and each app instance counts on its
// own — enough to stop a mistake or a stuck button from emptying the provider's free plan.
// The full recipient address is never logged (only a masked one, like a***@example.com).

import { canUseAdmin } from "@/lib/auth/permissions";
import * as UserModel from "@/lib/models/user";
import type { Account } from "@/lib/models/user";
import { checkMail, mailSettings, sendMail } from "@/lib/services/mailService";
import { TEST_EMAIL } from "@/lib/services/testEmail";

export const TEST_LIMIT = 5;
export const TEST_WINDOW_MS = 10 * 60 * 1000;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_MAX = 254;

// admin id → the times of their recent test emails
const recentSends = new Map<number, number[]>();

export type MailStatus = {
  connection: "connected" | "not reachable" | "not configured";
  reason?: string;
  host?: string;
  from?: string;
};

// The status card: the connection (checkMail) and the two values that are safe to show
export async function status(): Promise<MailStatus> {
  const check = await checkMail();
  const settings = mailSettings();
  const connection = check.status === "ok" ? "connected" : check.status === "down" ? "not reachable" : "not configured";
  return { connection, reason: check.reason, host: settings?.host, from: settings?.from };
}

// The form's default recipient: the admin's own email ("" if none)
export async function ownEmail(viewer: Account): Promise<string> {
  const user = await UserModel.getUserById(viewer.id);
  return typeof user?.email === "string" ? user.email : "";
}

export type SendResult =
  | { fields: { to: string } }
  | { error: string }
  | { sent: true; to: string }
  | { sent: false; reason: string };

// "a***@example.com": enough to recognise it in a log, not the address itself
function masked(address: string): string {
  const [name, domain] = address.split("@");
  return `${name.slice(0, 1)}***@${domain}`;
}

export async function sendTest(viewer: Account, input: string): Promise<SendResult> {
  if (!canUseAdmin(viewer)) return { error: "Only an admin can send a test email." };

  const to = input.trim();
  if (to === "") return { fields: { to: "Enter an email address." } };
  if (to.length > EMAIL_MAX || !EMAIL_PATTERN.test(to)) {
    return { fields: { to: "Enter a valid email address, like name@example.com." } };
  }

  const now = Date.now();
  const recent = (recentSends.get(viewer.id) ?? []).filter((time) => now - time < TEST_WINDOW_MS);
  if (recent.length >= TEST_LIMIT) {
    const minutes = Math.max(1, Math.ceil((recent[0] + TEST_WINDOW_MS - now) / 60_000));
    recentSends.set(viewer.id, recent);
    return {
      error: `You've sent ${TEST_LIMIT} test emails in the last 10 minutes. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    };
  }
  recent.push(now);
  recentSends.set(viewer.id, recent);

  const result = await sendMail(to, TEST_EMAIL.subject, TEST_EMAIL.text, TEST_EMAIL.html);
  console.log(`mail test by admin #${viewer.id} to ${masked(to)}: ${result.sent ? "sent" : "not sent"}`);
  return result.sent ? { sent: true, to } : { sent: false, reason: result.reason };
}
