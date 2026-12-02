// What /register/done shows after a sign-up: the new account's email and whether the verification
// email went out. A short-lived httpOnly cookie set by the sign-up Server Action (so the address
// stays clean — no email in the URL) and read by the done page. Server-only (next/headers).

import { cookies } from "next/headers";

const COOKIE = "register_notice";
const MAX_AGE = 60 * 60; // 1 hour: long enough to come back and press "Send the link again"
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type RegisterNotice = { email: string; sent: boolean };

export async function setRegisterNotice(notice: RegisterNotice): Promise<void> {
  (await cookies()).set(COOKIE, `${notice.sent ? 1 : 0}|${encodeURIComponent(notice.email)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/register",
    maxAge: MAX_AGE,
  });
}

// The notice, or undefined (none, expired, or not in our format)
export async function readRegisterNotice(): Promise<RegisterNotice | undefined> {
  const value = (await cookies()).get(COOKIE)?.value;
  const match = value?.match(/^([01])\|(.+)$/);
  if (!match) return undefined;
  try {
    const email = decodeURIComponent(match[2]);
    return email.length <= 254 && EMAIL_PATTERN.test(email) ? { email, sent: match[1] === "1" } : undefined;
  } catch {
    return undefined;
  }
}
