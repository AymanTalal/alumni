import * as ApiHealthController from "@/lib/controllers/ApiHealthController";
import { withApiMiddleware } from "@/lib/middleware";

// GET "/api/health" → JSON { "status": "ok", "mail": "ok" }, or 503 { "status": "down", "mail": "down" }
// when the mail server can't be reached (the mail check, through the mail service).
// Route → Controller → Service: this file only maps the HTTP method to ApiHealthController.
// Public (no login needed). Every handler goes through the API middleware line (lib/middleware): the
// logger, the error handler (503 / 500 for unexpected errors), then the auth step (it passes on who
// is logged in, if anyone).
export const GET = withApiMiddleware(() =>
  ApiHealthController.get(),
);
