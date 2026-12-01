// Hands the logged-in user from the auth middleware to the controller, for one API request.
// The middleware line passes the SAME Request object to every step, so the user is remembered next to
// it (a WeakMap: the entry disappears with the request). A controller calls requestUser(request):
// the account, or null for a guest on a route a guest may use. A route the middleware didn't wrap
// gives null — never a user — so a forgotten middleware fails closed.

import type { Account } from "@/lib/models/user";

const users = new WeakMap<Request, Account | null>();

export function setRequestUser(request: Request, account: Account | null): void {
  users.set(request, account);
}

export function requestUser(request: Request): Account | null {
  return users.get(request) ?? null;
}
