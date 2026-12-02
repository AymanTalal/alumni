// The bot check around the captcha service (lib/services/captchaService.ts): the words people see
// (BRAND.md voice) and the visitor's IP address to send along (optional for Cloudflare). Used by the
// Server Actions of /register, /login and /forgot-password and by their API controllers.

import { headers } from "next/headers";
import type { CaptchaResult } from "@/lib/services/captchaService";

// The form field the Turnstile box fills (CaptchaBox) and the JSON field of the API
export const CAPTCHA_FIELD = "captchaToken";

const MESSAGES: Record<Extract<CaptchaResult, { ok: false }>["reason"], string> = {
  missing: "Please complete the check that you're human, then try again.",
  failed: "We couldn't confirm that you're human. Please try again.",
  unavailable: "We couldn't check that you're human. Please try again.",
};

export const captchaMessage = (reason: keyof typeof MESSAGES): string => MESSAGES[reason];

// The first address in X-Forwarded-For (set by a proxy), or X-Real-IP; undefined for none or a
// loopback address (local development), which tells Cloudflare nothing
function pickIp(forwarded: string | null, real: string | null): string | undefined {
  const ip = (forwarded?.split(",")[0] ?? real ?? "").trim();
  return ip === "" || ip === "::1" || ip.startsWith("127.") ? undefined : ip;
}

// In a Server Action
export async function requestIp(): Promise<string | undefined> {
  const list = await headers();
  return pickIp(list.get("x-forwarded-for"), list.get("x-real-ip"));
}

// In an API controller
export const ipOf = (request: Request): string | undefined =>
  pickIp(request.headers.get("x-forwarded-for"), request.headers.get("x-real-ip"));
