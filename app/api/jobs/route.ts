import * as ApiJobPostingController from "@/lib/controllers/ApiJobPostingController";
import { LOGGED_IN, withApiMiddleware } from "@/lib/middleware";

// GET  "/api/jobs" → list every job posting, newest first (JSON)
// POST "/api/jobs" → create a job posting from JSON or form-data (JSON, 201)
// The owner of a new posting is the logged-in user (job_postings.created_by, migration 008).
// Route → Controller → Model: this file only maps HTTP methods to ApiJobPostingController,
// which calls the JobPosting Model (where the rules live) and builds the JSON response.

// Every handler goes through the API middleware line (lib/middleware): the logger, the error
// handler (503 / 500 for unexpected errors), then the auth step (401 / 403, lib/middleware/auth.ts).
// Who may call it (ddd.md permissions; lib/auth/permissions.ts): GET: everyone · POST: logged in (the owner is the logged-in user).
export const GET = withApiMiddleware(() =>
  ApiJobPostingController.getAll(),
);

export const POST = withApiMiddleware((request: Request) =>
  ApiJobPostingController.create(request),
  LOGGED_IN,
);
