// The 400 answer of the JSON API when the bot check didn't pass (POST /api/register, /api/login,
// /api/forgot-password with captcha configured): no captchaToken, a token Cloudflare refused, or
// Cloudflare didn't answer in time. A fixed sentence — never the token or Cloudflare's reply.

import { NextResponse } from "next/server";

export function captchaFailed() {
  return NextResponse.json({ error: "captcha failed" }, { status: 400 });
}
