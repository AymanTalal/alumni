// One-time "flash" messages (e.g. "You are logged out."): a Server Action sets a short-lived cookie
// and redirects to a clean URL; the layout reads the cookie and shows the message ONCE — the message
// component clears the cookie right away (clearFlashAction), so a refresh no longer shows it.
// (Without JavaScript the cookie simply expires after FLASH_MAX_AGE seconds.)
// Only a few fixed messages exist: the cookie holds a KEY (and, for the admin mail test, one short
// detail that is checked again when it is read: an email address, or the mail service's own short
// reason), never free text. Server-only (next/headers).

import { cookies } from "next/headers";

export const FLASH_COOKIE = "flash";
const FLASH_MAX_AGE = 60; // seconds

// The messages, in the BRAND.md voice
const MESSAGES = {
  "logged-out": "You are logged out.",
  "password-changed": "Your password was changed. You can log in now.",
} as const;

// Messages with one detail, each with the check its detail must pass (or the message isn't shown)
const DETAIL_MESSAGES = {
  // the admin mail test (/admin/mail): the recipient, or the mail service's short reason
  "mail-sent": {
    text: (to: string) => `Test email sent to ${to}. Check that inbox.`,
    valid: (to: string) => to.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to),
  },
  "mail-failed": {
    text: (reason: string) => `We couldn't send the test email: ${reason}.`,
    valid: (reason: string) => /^[A-Za-z0-9 ().,;:'_-]{1,200}$/.test(reason),
  },
} as const;

export type FlashKey = keyof typeof MESSAGES;
export type FlashDetailKey = keyof typeof DETAIL_MESSAGES;

// In a Server Action (or Route Handler): remember a message for the next page
export async function setFlash(key: FlashKey): Promise<void>;
export async function setFlash(key: FlashDetailKey, detail: string): Promise<void>;
export async function setFlash(key: FlashKey | FlashDetailKey, detail?: string): Promise<void> {
  const value = detail === undefined ? key : `${key}|${encodeURIComponent(detail)}`;
  (await cookies()).set(FLASH_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: FLASH_MAX_AGE,
  });
}

// In a Server Component (the layout): the message waiting to be shown, or undefined
export async function readFlash(): Promise<string | undefined> {
  const value = (await cookies()).get(FLASH_COOKIE)?.value;
  if (!value) return undefined;
  if (value in MESSAGES) return MESSAGES[value as FlashKey];
  const [key, encoded] = value.split("|", 2);
  if (!(key in DETAIL_MESSAGES) || encoded === undefined) return undefined;
  let detail: string;
  try {
    detail = decodeURIComponent(encoded);
  } catch {
    return undefined;
  }
  const message = DETAIL_MESSAGES[key as FlashDetailKey];
  return message.valid(detail) ? message.text(detail) : undefined;
}

// In a Server Action: the message has been shown (or closed) — forget it
export async function clearFlash(): Promise<void> {
  (await cookies()).delete(FLASH_COOKIE);
}
