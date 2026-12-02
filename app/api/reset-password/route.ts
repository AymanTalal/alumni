import * as ApiAccountEmailController from "@/lib/controllers/ApiAccountEmailController";
import { withApiMiddleware } from "@/lib/middleware";

// POST "/api/reset-password" → set a new password with a reset link (public): { token, password, confirmPassword }
// Route → Controller: this file only maps the method to ApiAccountEmailController.
// Goes through the API middleware line (lib/middleware): the logger (never logs the body, so no token
// or password is logged), the error handler (503 / 500), then the auth step. Who may call it: everyone.
export const POST = withApiMiddleware((request: Request) =>
  ApiAccountEmailController.resetPassword(request),
);
