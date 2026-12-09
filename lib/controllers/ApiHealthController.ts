// Health Controller for the JSON API side: GET /api/health — the deploy gate (Week 12: CI checks it,
// Render's healthCheckPath checks it before a new version goes live).
// The STATUS depends only on the app and its DATABASE (lib/models/health.ts). The outside services
// are REPORTED but never turn the answer into 503: a mail outage, or a CI machine with no mail keys,
// must not block a deploy or take the site "down". Each service is asked through its own service file
// (never the provider directly); every check has a timeout and never throws, and mail / photos are
// cached for 30 seconds, so a monitor asking every few seconds doesn't call the providers each time.
//
// 200 { "status": "ok", "database": "ok",
//       "mail":    "ok" | "down" | "not configured",
//       "photos":  "ok" | "down" | "not configured",      (Cloudinary)
//       "captcha": "configured" | "not configured",      (Turnstile: no ping exists; the setting only)
//       "version": { "commit": "abc1234" | "dev", "builtAt": "2026-12-09T10:00:00.000Z" } }  (lib/version.ts)
// 503 { "error": "service unavailable", "reason": "The database is not reachable. Try again later." }
//     — the database is down: checkDatabase throws and the error handler answers (logged to logs/error.log)
// The answer never says why a service is down (no host, account or error text): that is logged.

import { NextResponse } from "next/server";
import { checkDatabase } from "@/lib/models/health";
import { captchaStatus } from "@/lib/services/captchaService";
import { checkImages } from "@/lib/services/imageService";
import { checkMail } from "@/lib/services/mailService";
import { getVersion } from "@/lib/version";

export const get = async () => {
  const [database, mail, photos] = await Promise.all([checkDatabase(), checkMail(), checkImages()]);
  return NextResponse.json({ status: "ok", database, mail: mail.status, photos, captcha: captchaStatus(), version: getVersion() });
};
