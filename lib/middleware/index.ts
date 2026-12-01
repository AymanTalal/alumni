// The middleware lines every API route handler goes through (app/api/**/route.ts), built with
// chain() in order — the first one is the outermost: it sees the request first and the response last.
//
//   routes without an id:  request → withLogger → withErrorHandler → auth → route handler → controller
//   routes with an [id]:   request → withLogger → withErrorHandler → auth → withExists(resource) → route handler → controller
//   (the planned validation middleware goes after the 404 guard)
//
//   - withLogger is first, so it logs the FINAL status (also the error handler's 503 / 500, the auth
//     step's 401 / 403 and the guard's 404) and times the whole request.
//   - withErrorHandler catches every error from the auth step, the guard, the route handler, the
//     controller and the Models, and answers one safe JSON shape (503 / 500), logging the stack once.
//   - auth (lib/middleware/auth.ts): withAuth reads and checks the card (401 "login required" where a
//     login is needed) and passes the user on; requireRole answers 403 "not allowed". It comes BEFORE
//     the 404 guard, so a guest gets 401, not 404.
//   - withExists answers 404 { error, reason } and stops if the row in the URL doesn't exist.
// The "own" / "self" checks need the row, so they are in the controllers (after the guard), with the
// same 403. Later middlewares (e.g. validation) are added here, so every route gets them without
// changing the route files.
//
// Usage in a route.ts — the second argument says who may call it (PUBLIC when left out):
//   export const GET = withApiMiddleware(() => SomeController.getAll());                    // everyone
//   export const POST = withApiMiddleware((request: Request) => …, LOGGED_IN);             // logged in
//   export const DELETE = withExistingResource("user", only("admin"))((request, context) => …);

import { type Access, authSteps, PUBLIC } from "./auth";
import { chain, type RouteHandler } from "./chain";
import { withErrorHandler } from "./errorHandler";
import { withLogger } from "./logger";
import { type Resource, withExists } from "./notFoundGuard";

export { LOGGED_IN, only, PUBLIC } from "./auth";

// The line for a route without an id: the logger, the error handler, then the auth step
export function withApiMiddleware<Rest extends unknown[]>(handler: RouteHandler<Rest>, access: Access = PUBLIC) {
  return chain(withLogger, withErrorHandler, ...authSteps(access))(handler);
}

// The line for a route with an [id] in its path: the logger, the error handler, the auth step, then
// the 404 guard for that resource.
export const withExistingResource = (resource: Resource, access: Access = PUBLIC) =>
  chain(withLogger, withErrorHandler, ...authSteps(access), withExists(resource));
