// Auth middleware — the bouncer: it checks the card BEFORE the route (ddd.md, "Auth middleware").
//   401 = I don't know who you are.        { "error": "login required" }
//   403 = I know who you are, and the answer is no.   { "error": "not allowed" }
// Written once, here, for the JSON API, and — with the same "who holds this card?" function — for the
// pages and Server Actions (requireLogin / allowOnly below), which call the models directly and so
// must check too. WHO may do WHAT is in lib/auth/permissions.ts.
//
// The card: "Authorization: Bearer <token>" (API clients), or the login cookie (the browser — pages,
// Server Actions, and a fetch from the site). Verified (signature, HS256, exp), then the user and the
// role are loaded from the DATABASE (question 43), so a deleted user's card stops working at once.
//
// API line (lib/middleware/index.ts):
//   logger → error handler → auth (withAuth, requireRole) → 404 guard → validation (planned) → controller
// The auth step comes before the 404 guard, so a guest gets 401 (not 404 — which would tell whether
// the record exists — and not 400).

import { forbidden, redirect } from "next/navigation";
import { canUseAdmin } from "@/lib/auth/permissions";
import { accountForToken, getCurrentUser } from "@/lib/auth/session";
import { requestUser, setRequestUser } from "@/lib/auth/requestUser";
import { TOKEN_COOKIE } from "@/lib/auth/token";
import { notAllowed } from "@/lib/http/forbidden";
import { loginRequired } from "@/lib/http/unauthorized";
import type { Account, Role } from "@/lib/models/user";
import type { Middleware, RouteHandler } from "./chain";

// ---- Who may call an API route ----------------------------------------------------------------

// How a route is guarded: open to guests too (the user, if any, is still passed on), any logged-in
// user, or only some roles.
export type Access = { login: boolean; roles?: readonly Role[] };
export const PUBLIC: Access = { login: false };
export const LOGGED_IN: Access = { login: true };
export const only = (...roles: Role[]): Access => ({ login: true, roles });

// The token from "Authorization: Bearer <token>", else from the login cookie
function tokenFrom(request: Request): string | undefined {
  const bearer = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)\s*$/i);
  if (bearer) return bearer[1];
  const cookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${TOKEN_COOKIE}=`));
  return cookie ? decodeURIComponent(cookie.slice(TOKEN_COOKIE.length + 1)) : undefined;
}

// withAuth: reads and checks the card, and hands the account (or null) to the controller through
// requestUser(request). On a route that needs a login, no card, a bad card, an expired card or a
// deleted user → 401 { "error": "login required" }, and the route is not reached. On a public route
// a card that isn't valid simply means "a guest" (so an old token can't block logging in again).
// A failed database lookup throws on to the error handler (503 / 500), which comes before it.
export function withAuth(required: boolean): Middleware {
  return <Rest extends unknown[]>(handler: RouteHandler<Rest>) =>
    async (request: Request, ...rest: Rest) => {
      const account = await accountForToken(tokenFrom(request));
      if (required && !account) return loginRequired();
      setRequestUser(request, account);
      return handler(request, ...rest);
    };
}

// requireRole: after withAuth — a logged-in user without one of these roles → 403 { "error": "not allowed" }
export function requireRole(...roles: Role[]): Middleware {
  return <Rest extends unknown[]>(handler: RouteHandler<Rest>) =>
    async (request: Request, ...rest: Rest) => {
      const account = requestUser(request);
      if (!account) return loginRequired();
      if (!roles.includes(account.role)) return notAllowed();
      return handler(request, ...rest);
    };
}

// The auth steps of a line for this access
export function authSteps(access: Access): Middleware[] {
  const steps = [withAuth(access.login)];
  if (access.roles) steps.push(requireRole(...access.roles));
  return steps;
}

// ---- The same bouncer for pages and Server Actions ---------------------------------------------
// Pages and Server Actions can't answer a JSON 401 / 403, so:
//   a guest                → redirect to /login?next=<the page>, and back after logging in
//   logged in, but "no"    → forbidden(): the designed 403 page (app/forbidden.tsx), status 403

// The logged-in user, or (for a guest) a redirect to the login page that comes back to `path`
export async function requireLogin(path: string): Promise<Account> {
  const account = await getCurrentUser();
  if (!account) redirect(`/login?next=${encodeURIComponent(path)}`);
  return account;
}

// Stops with the 403 page when the answer is no (use it after requireLogin)
export function allowOnly(allowed: boolean): void {
  if (!allowed) forbidden();
}

// The admin panel (/admin, its pages and its Server Actions): a guest → /login?next=<path>, a
// logged-in user who isn't an admin → the 403 page. Returns the admin's account.
export async function requireAdmin(path: string): Promise<Account> {
  const account = await requireLogin(path);
  allowOnly(canUseAdmin(account));
  return account;
}

// The viewer of a page that guests may see too (null for a guest), to choose which buttons to show
export const currentViewer = getCurrentUser;
