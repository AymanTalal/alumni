import * as ApiApplicationController from "@/lib/controllers/ApiApplicationController";
import { LOGGED_IN, withApiMiddleware } from "@/lib/middleware";

// GET "/api/applications" → list every application, newest first (JSON)
// Applications are created through the nested route POST /api/jobs/:id/applications.
// Route → Controller → Model: this file only maps HTTP methods to ApiApplicationController,
// which calls the Application Model (where the rules live) and builds the JSON response.

// Every handler goes through the API middleware line (lib/middleware): the logger, the error
// handler (503 / 500 for unexpected errors), then the auth step (401 / 403, lib/middleware/auth.ts).
// Who may call it (ddd.md permissions; lib/auth/permissions.ts): GET: logged in — a graduate gets only their own, an admin all.
export const GET = withApiMiddleware((request: Request) =>
  ApiApplicationController.getAll(request),
  LOGGED_IN,
);
