import * as ApiHealthController from "@/lib/controllers/ApiHealthController";
import { withApiMiddleware } from "@/lib/middleware";

// GET "/api/health" → 200 { "status": "ok", "database": "ok", "mail": …, "photos": …, "captcha": … }
// when the app and its database work (mail, photos and captcha are only reported: ok / down / not
// configured); 503 when the database can't be reached. The deploy gate: CI (.github/workflows/ci.yml)
// and Render (render.yaml, healthCheckPath) check it.
// Route → Controller → Model / Services: this file only maps the HTTP method to ApiHealthController.
// Public (no login needed). Every handler goes through the API middleware line (lib/middleware): the
// logger, the error handler (503 / 500 for unexpected errors), then the auth step (it passes on who
// is logged in, if anyone).
export const GET = withApiMiddleware(() =>
  ApiHealthController.get(),
);
