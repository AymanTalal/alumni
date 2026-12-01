// One-time "flash" messages (e.g. "You are logged out."): a Server Action sets a short-lived cookie
// and redirects to a clean URL; the layout reads the cookie and shows the message ONCE — the message
// component clears the cookie right away (clearFlashAction), so a refresh no longer shows it.
// (Without JavaScript the cookie simply expires after FLASH_MAX_AGE seconds.)
// Only a few fixed messages exist: the cookie holds a KEY, never free text, so nothing a visitor
// sends can end up on the page. Server-only (next/headers).

import { cookies } from "next/headers";

export const FLASH_COOKIE = "flash";
const FLASH_MAX_AGE = 60; // seconds

// The messages, in the BRAND.md voice
const MESSAGES = {
  "logged-out": "You are logged out.",
} as const;

export type FlashKey = keyof typeof MESSAGES;

// In a Server Action (or Route Handler): remember a message for the next page
export async function setFlash(key: FlashKey): Promise<void> {
  (await cookies()).set(FLASH_COOKIE, key, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: FLASH_MAX_AGE,
  });
}

// In a Server Component (the layout): the message waiting to be shown, or undefined
export async function readFlash(): Promise<string | undefined> {
  const key = (await cookies()).get(FLASH_COOKIE)?.value;
  return key && key in MESSAGES ? MESSAGES[key as FlashKey] : undefined;
}

// In a Server Action: the message has been shown (or closed) — forget it
export async function clearFlash(): Promise<void> {
  (await cookies()).delete(FLASH_COOKIE);
}
