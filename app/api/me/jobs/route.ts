import * as ApiMeController from "@/lib/controllers/ApiMeController";
import { LOGGED_IN, withApiMiddleware } from "@/lib/middleware";

// GET "/api/me/jobs" → the job postings YOU own, with applications counts and applicants
// The account is ALWAYS the logged-in user (the token or the cookie) — never an id from the URL or
// the body. Route → Controller → Model: this file only maps the method to ApiMeController.
// Who may call it (ddd.md permissions; lib/auth/permissions.ts): logged in (401 otherwise).
// The API middleware line: the logger, the error handler, then the auth step (401 without a valid card).
export const GET = withApiMiddleware((request: Request) =>
  ApiMeController.jobPostings(request),
  LOGGED_IN,
);
