import * as ApiRegisterController from "@/lib/controllers/ApiRegisterController";
import { withApiMiddleware } from "@/lib/middleware";

// POST "/api/register" → sign up (public): creates a graduate account (JSON, 201)
// Route → Controller → Model: this file only maps the HTTP method to ApiRegisterController, which
// reads the body, calls the User Model (registerUser, where the rules live) and builds the answer.

// Goes through the API middleware line (lib/middleware): the logger, the error handler
// (503 / 500 for unexpected errors), then the auth step (it passes on who is logged in, if anyone). The logger never logs the body, so the password isn't logged.
// Who may call it (ddd.md permissions; lib/auth/permissions.ts): POST: guests and admins (a logged-in graduate gets 403, checked in the controller).
export const POST = withApiMiddleware((request: Request) =>
  ApiRegisterController.register(request),
);
