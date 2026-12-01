import * as ApiAuthController from "@/lib/controllers/ApiAuthController";
import { withApiMiddleware } from "@/lib/middleware";

// POST "/api/login" → log in (public): { email, password } → 200 { token } or 401
// Route → Controller → Model: this file only maps the HTTP method to ApiAuthController.
// Goes through the API middleware line (lib/middleware): the logger (which never logs the body,
// so the password isn't logged), the error handler (503 / 500), then the auth step (passes on who, if anyone).
// Who may call it (ddd.md permissions; lib/auth/permissions.ts): POST: everyone.
export const POST = withApiMiddleware((request: Request) =>
  ApiAuthController.login(request),
);
