import * as ApiAuthController from "@/lib/controllers/ApiAuthController";
import * as ApiMeController from "@/lib/controllers/ApiMeController";
import { LOGGED_IN, withApiMiddleware } from "@/lib/middleware";

// GET   "/api/me" → the logged-in user { id, name, role } (Authorization: Bearer <token>), or 401
// PATCH "/api/me" → change YOUR profile (name, department, city, graduationYear) — never another user's
// Route → Controller → Model: this file only maps the HTTP method to ApiAuthController.
// Goes through the API middleware line (lib/middleware): the logger (which never logs headers, so
// the token isn't logged), the error handler (503 / 500), then the auth step (401 without a valid card).
// Who may call it (ddd.md permissions; lib/auth/permissions.ts): GET: logged in (the auth middleware answers 401 otherwise).
export const GET = withApiMiddleware((request: Request) =>
  ApiAuthController.me(request),
  LOGGED_IN,
);

export const PATCH = withApiMiddleware((request: Request) =>
  ApiMeController.updateProfile(request),
  LOGGED_IN,
);
