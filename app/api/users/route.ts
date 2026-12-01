import * as ApiUserController from "@/lib/controllers/ApiUserController";
import { LOGGED_IN, only, withApiMiddleware } from "@/lib/middleware";

// GET  "/api/users" → list all users (JSON)
// POST "/api/users" → create a user from form-data (JSON, 201)
// Route → Controller → Model: this file only maps HTTP methods to ApiUserController,
// which validates the request, calls the User Model and builds the JSON response.

// Every handler goes through the API middleware line (lib/middleware): the logger, the error
// handler (503 / 500 for unexpected errors), then the auth step (401 / 403, lib/middleware/auth.ts).
// Who may call it (ddd.md permissions; lib/auth/permissions.ts): GET: logged in · POST (add a person): admin only.
export const GET = withApiMiddleware(() =>
  ApiUserController.getAll(),
  LOGGED_IN,
);

export const POST = withApiMiddleware((request: Request) =>
  ApiUserController.create(request),
  only("admin"),
);
