// The 5xx answers of the whole JSON API, used by the error handler middleware
// (lib/middleware/errorHandler.ts). They never contain the error's message, stack trace, SQL,
// table or constraint names, or file paths — those are only logged on the server.
//
//   503 { "error": "service unavailable", "reason": "The database is not reachable. Try again later." }
//       (the photo routes use the same shape with their own reason)
//   500 { "error": "internal error" }

import { NextResponse } from "next/server";

const DATABASE_DOWN = "The database is not reachable. Try again later.";

// The database can't be reached (stopped, refusing connections, timing out) — or, with a `reason`,
// another service we depend on (e.g. photo uploads: not configured, or Cloudinary didn't take it).
// The reason is always one of our own fixed sentences, never a provider's text.
export function serviceUnavailable(reason: string = DATABASE_DOWN) {
  return NextResponse.json({ error: "service unavailable", reason }, { status: 503 });
}

// Any other unexpected error
export function internalError() {
  return NextResponse.json({ error: "internal error" }, { status: 500 });
}
