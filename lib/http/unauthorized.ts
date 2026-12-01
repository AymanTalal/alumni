// The 401 answers of the JSON API (ddd.md, "Error shapes of the JSON API"). Fixed sentences: they
// never say which part was wrong (unknown email or wrong password; missing, broken or expired token).
//   401 = I don't know who you are.
// Both carry WWW-Authenticate: Bearer, the standard hint that a bearer token is expected.

import { NextResponse } from "next/server";

const HEADERS = { "WWW-Authenticate": "Bearer" };

// POST /api/login: unknown email, wrong password or no password yet — always this one answer
export function invalidLogin() {
  return NextResponse.json({ error: "invalid email or password" }, { status: 401, headers: HEADERS });
}

// A route that needs a login got no token, a broken or expired one, or one for a deleted user
export function loginRequired() {
  return NextResponse.json({ error: "login required" }, { status: 401, headers: HEADERS });
}
