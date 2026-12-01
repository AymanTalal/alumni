import * as ApiJobPostingController from "@/lib/controllers/ApiJobPostingController";
import { LOGGED_IN, withExistingResource } from "@/lib/middleware";

// POST "/api/users/:id/jobs" → create a job posting OWNED BY user {id} (JSON or form-data, 201)
// Re-added in Week 10 with the owner column job_postings.created_by (migration 008).
// Route → Controller → Model: this file only maps the HTTP method to ApiJobPostingController.

// Who may call it (ddd.md permissions; lib/auth/permissions.ts): logged in — only for yourself
// ({id} = you), or an admin for any existing user; anyone else gets 403 (checked in the controller).
type Context = RouteContext<"/api/users/[id]/jobs">;

// The API middleware line (lib/middleware): the logger, the error handler, the auth step (401 for a
// guest), then the 404 guard ("No user with id …").
export const POST = withExistingResource("user", LOGGED_IN)((request: Request, context: Context) =>
  ApiJobPostingController.createForUser(request, context),
);
