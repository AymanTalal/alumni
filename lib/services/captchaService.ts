// Captcha service — the second service of the service layer (docs/services.md): "the browser shows the
// box, the server decides". The Turnstile box (lib/views/ui/CaptchaBox.tsx) gives the browser a
// one-use token; verify() asks Cloudflare whether that token is real. THIS file is the only code that
// reads TURNSTILE_SECRET_KEY and the only code that talks to Cloudflare. Switching keys (Cloudflare's
// test keys, real keys from the dashboard) is a .env change, 0 lines of code.
//
// Rules (the same as every service): a timeout (5 seconds); a short RESULT instead of an exception;
// never logs the secret or the token; "not configured" when the key is missing.
//   - no TURNSTILE_SECRET_KEY → the check is SKIPPED (logged once, "captcha not configured"), so the
//     app runs from zero without a Cloudflare account
//   - Cloudflare doesn't answer in 5 seconds (or can't be reached) → REFUSED ("unavailable"): skipping
//     would let bots through whenever Cloudflare is slow; the person can simply try again
// No HTTP framework or Next.js code here.

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export const CAPTCHA_TIMEOUT_MS = 5000;

// ok (skipped = not configured), or why not:
//   missing     → no token was sent (the box wasn't completed)
//   failed      → Cloudflare said no (invalid, expired or already used token)
//   unavailable → Cloudflare didn't answer in time, or answered something we can't read
export type CaptchaResult = { ok: true; skipped?: true } | { ok: false; reason: "missing" | "failed" | "unavailable" };

// Logged once per server process: kept on globalThis, because the pages and the API routes load
// their own copy of this module
const flags = globalThis as typeof globalThis & { captchaNotConfiguredLogged?: boolean };

// The secret from .env, read at call time (a changed .env is picked up), or null when not set
function secretKey(): string | null {
  const secret = (process.env.TURNSTILE_SECRET_KEY ?? "").trim();
  return secret === "" || secret.includes("replace-with-") ? null : secret;
}

// For GET /api/health: whether the secret key is set. Cloudflare has no "ping" to call, so this
// reports the setting only ("configured"), never whether Cloudflare answers.
export function captchaStatus(): "configured" | "not configured" {
  return secretKey() ? "configured" : "not configured";
}

// Checks one token with Cloudflare. Never throws.
export async function verify(token: unknown, remoteIp?: string): Promise<CaptchaResult> {
  const secret = secretKey();
  if (!secret) {
    if (!flags.captchaNotConfiguredLogged) {
      flags.captchaNotConfiguredLogged = true;
      console.log("captchaService: captcha not configured (no TURNSTILE_SECRET_KEY): the check is skipped");
    }
    return { ok: true, skipped: true };
  }
  // A Turnstile token is at most 2048 characters
  if (typeof token !== "string" || token.trim() === "" || token.length > 2048) return { ok: false, reason: "missing" };

  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set("remoteip", remoteIp);
  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(CAPTCHA_TIMEOUT_MS),
      cache: "no-store",
    });
    const result = (await response.json()) as { success?: unknown; "error-codes"?: unknown };
    if (result.success === true) return { ok: true };
    // Cloudflare's own codes (e.g. invalid-input-response, timeout-or-duplicate) — safe to log, they
    // hold no secret and no token
    const codes = Array.isArray(result["error-codes"]) ? result["error-codes"].join(",") : "none";
    console.error(`captchaService: the check failed (${codes})`);
    return { ok: false, reason: codes.includes("internal-error") ? "unavailable" : "failed" };
  } catch (error) {
    const name = (error as { name?: string })?.name ?? "Error";
    console.error(`captchaService: Cloudflare did not answer (${name === "TimeoutError" ? `no answer within ${CAPTCHA_TIMEOUT_MS / 1000} seconds` : name})`);
    return { ok: false, reason: "unavailable" };
  }
}
