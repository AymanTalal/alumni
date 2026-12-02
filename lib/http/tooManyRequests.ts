// The 429 answer of the JSON API: too many tries in a short time (e.g. asking for an email link more
// than 3 times per email in 15 minutes). Retry-After says how many seconds to wait.

import { NextResponse } from "next/server";

export function tooManyRequests(retryMinutes: number) {
  return NextResponse.json(
    { error: "too many requests", reason: `Try again in ${retryMinutes} minute${retryMinutes === 1 ? "" : "s"}.` },
    { status: 429, headers: { "Retry-After": String(retryMinutes * 60) } },
  );
}
