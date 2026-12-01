// Job Posting Controller for the JSON API side (used by /api/jobs, /api/jobs/{id} and
// /api/users/{id}/jobs). A posting's OWNER (createdBy) is the logged-in user who posted it — never
// taken from the body; the owner or an admin may change or delete it (403 "not allowed" otherwise).
// Who may call each route is checked before the controller by the auth middleware; the ownership
// rules need the posting, so they are checked here, through lib/auth/permissions.ts.
// Each function takes the Request (and the route params where needed), calls the JobPosting Model,
// and returns a NextResponse.json() with the right status code.
// It never stores data itself and has no rules of its own: the rules live in the JobPosting Model
// (validateJobPosting), and this controller only turns the Model's results into HTTP responses.
// Unexpected errors (e.g. the database is down) are not caught here: the error handler middleware
// (lib/middleware/errorHandler.ts) answers them — 400 for data the database rejects, 503 or 500.

import { NextResponse } from "next/server";
import { canEditJobPosting, canPostJobFor } from "@/lib/auth/permissions";
import { requestUser } from "@/lib/auth/requestUser";
import { notAllowed } from "@/lib/http/forbidden";
import { loginRequired } from "@/lib/http/unauthorized";
import { notFound } from "@/lib/http/notFound";
import * as JobPostingModel from "@/lib/models/jobPosting";
import type { JobPostingData, JobPostingError } from "@/lib/models/jobPosting";

// The second argument Next.js passes to a route handler under app/api/jobs/[id]/
type IdParams = { params: Promise<{ id: string }> };

const BAD_BODY = "Request body must be JSON (application/json) or form-data";

// JSON error response with the given status code
function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

// 404 in the shared API shape: { error: "not found", reason: "No job posting with id …" }
const jobPostingNotFound = (id: string) => notFound(`No job posting with id ${id}`);

// Turns a problem reported by the Model into the matching HTTP response. id is the posting's id
// from the URL, for the 404 reason (there is none on create, which can't answer 404).
function errorResponse(result: JobPostingError, id = "") {
  switch (result.error) {
    case "validation":
    case "invalid-id":
      return jsonError(result.message, 400);
    case "not-found":
      return jobPostingNotFound(id);
  }
}

// Reads the request body as a plain object, from JSON or from form-data (so Postman works
// either way). Uploaded files are skipped. Returns null if the body is neither, or isn't
// a JSON object. Which fields are used, and their rules, is up to the Model.
async function readBody(request: Request): Promise<JobPostingData | null> {
  const type = request.headers.get("content-type") ?? "";
  try {
    if (type.includes("application/json")) {
      const body: unknown = await request.json();
      return body !== null && typeof body === "object" && !Array.isArray(body)
        ? (body as JobPostingData)
        : null;
    }
    const formData = await request.formData();
    const fields: JobPostingData = {};
    for (const [key, value] of formData) {
      if (typeof value === "string") fields[key] = value;
    }
    return fields;
  } catch {
    return null; // not valid JSON, or not form-data (e.g. an empty or plain-text body)
  }
}

// POST /api/jobs (logged in): creates a job posting from the body (JSON or form-data): title
// (required) and company. The OWNER is the logged-in user — any id, userId, createdBy or createdAt in
// the body is ignored. 201 with the new posting, or 400 for invalid data or a body that isn't JSON /
// form-data.
export const create = async (request: Request) => {
  const viewer = requestUser(request);
  if (!viewer) return loginRequired(); // the route's auth step already answered this; never reached

  const body = await readBody(request);
  if (body === null) return jsonError(BAD_BODY, 400);

  const result = await JobPostingModel.createJobPosting(body, viewer.id);
  if ("error" in result) return errorResponse(result);
  return NextResponse.json(result.jobPosting, { status: 201 });
};

// POST /api/users/{id}/jobs (logged in): creates a job posting OWNED BY user {id} (the 404 guard has
// checked that the user exists). Only for yourself, or an admin for anyone: otherwise 403.
// The same body and answers as POST /api/jobs.
export const createForUser = async (request: Request, { params }: IdParams) => {
  const { id } = await params;
  if (!canPostJobFor(requestUser(request), Number(id))) return notAllowed();

  const body = await readBody(request);
  if (body === null) return jsonError(BAD_BODY, 400);

  const result = await JobPostingModel.createJobPosting(body, Number(id));
  if ("error" in result) return errorResponse(result);
  return NextResponse.json(result.jobPosting, { status: 201 });
};

// May the logged-in user edit or delete posting {id}? Its owner or an admin; a posting with no owner
// only an admin. Returns the Response to send when the answer is no (or the posting doesn't exist).
async function refuseUnlessOwner(request: Request, id: string): Promise<Response | null> {
  const found = await JobPostingModel.getJobPostingById(id);
  if ("error" in found) return errorResponse(found, id);
  return canEditJobPosting(requestUser(request), found.jobPosting) ? null : notAllowed();
}

// GET /api/jobs: returns every job posting, newest first (an empty array if there are none). 200.
export const getAll = async () => {
  const { jobPostings } = await JobPostingModel.getAllJobPostings();
  return NextResponse.json(jobPostings);
};

// GET /api/jobs/{id}: returns the posting (200), 400 for an invalid id, or 404.
export const getById = async (_request: Request, { params }: IdParams) => {
  const { id } = await params;
  const result = await JobPostingModel.getJobPostingById(id);
  if ("error" in result) return errorResponse(result, id);
  return NextResponse.json(result.jobPosting);
};

// PATCH /api/jobs/{id}: changes only the fields sent (title and/or company, as JSON or
// form-data) and keeps the rest; any other field in the body is ignored.
// 200 with the updated posting, 400 for an invalid id or invalid data, or 404.
export const update = async (request: Request, { params }: IdParams) => {
  const { id } = await params;
  const refused = await refuseUnlessOwner(request, id); // the owner or an admin, else 403
  if (refused) return refused;

  const body = await readBody(request);
  if (body === null) return jsonError(BAD_BODY, 400);

  const result = await JobPostingModel.updateJobPosting(id, body);
  if ("error" in result) return errorResponse(result, id);
  return NextResponse.json(result.jobPosting);
};

// DELETE /api/jobs/{id}: removes the posting. 204 with no body, 400 for an invalid id, or 404.
const remove = async (request: Request, { params }: IdParams) => {
  const { id } = await params;
  const refused = await refuseUnlessOwner(request, id); // the owner or an admin, else 403
  if (refused) return refused;

  const result = await JobPostingModel.deleteJobPosting(id);
  if (typeof result === "object") return errorResponse(result, id);
  if (!result) return jobPostingNotFound(id);
  return new NextResponse(null, { status: 204 });
};

// "delete" is a reserved word, so the function is named remove and exported as delete:
// callers use ApiJobPostingController.delete(request, context).
export { remove as delete };
