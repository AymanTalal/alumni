// The 403 answer of the JSON API (ddd.md, "Error shapes of the JSON API"):
//   403 = I know who you are, and the answer is no.
// A fixed sentence: it never says which rule was broken or whether the record exists.
// Used by the auth middleware (requireRole) and by the controllers' "own" / "self" checks.

import { NextResponse } from "next/server";

export function notAllowed() {
  return NextResponse.json({ error: "not allowed" }, { status: 403 });
}
