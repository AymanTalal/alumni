// Application Controller for the JSON API side. Used by the nested routes /api/jobs/{id}/applications
// and /api/users/{id}/applications (the parent id comes from the URL), and by the direct routes
// /api/applications and /api/applications/{id}.
// Each function takes the Request (and the route params where needed), calls the Application Model,
// and returns a NextResponse.json() with the right status code.
// It never stores data itself and has no rules of its own: the rules live in the Application Model
// (validateApplication, validateStatus), and this controller only turns the Model's results into
// HTTP responses.
// Unexpected errors (e.g. the database is down) are not caught here: the error handler middleware
// (lib/middleware/errorHandler.ts) answers them — 400 for data the database rejects, 503 or 500.
// Who may call each route is checked before the controller by the auth middleware (applying: a
// graduate; the applicants and status changes: an admin); "own" rules need the row, so they are
// checked here, through lib/auth/permissions.ts (403 "not allowed").

import { NextResponse } from "next/server";
import {
  canApplyTo,
  canChangeApplicationStatus,
  canSeeAllApplications,
  canSeeApplicants,
  canSeeApplication,
  canSeeApplicationsOf,
  canWithdrawApplication,
} from "@/lib/auth/permissions";
import { requestUser } from "@/lib/auth/requestUser";
import { notAllowed } from "@/lib/http/forbidden";
import { loginRequired } from "@/lib/http/unauthorized";
import { notFound } from "@/lib/http/notFound";
import * as ApplicationModel from "@/lib/models/application";
import * as JobPostingModel from "@/lib/models/jobPosting";
import type { ApplicationData, ApplicationError } from "@/lib/models/application";

// The second argument Next.js passes to a route handler under a [id] folder
type IdParams = { params: Promise<{ id: string }> };

const BAD_BODY = "Request body must be JSON (application/json) or form-data";
const ALREADY_APPLIED = "User already applied to this job posting";

// JSON error response with the given status code
function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

// The ids a request is about (from the URL, or userId from the body), for the 404 reasons
type Ids = { applicationId?: string; userId?: unknown; jobPostingId?: string };

// Turns a problem reported by the Model into the matching HTTP response. A 404 uses the shared
// API shape: { error: "not found", reason: "No user with id 99999" }.
function errorResponse(result: ApplicationError, ids: Ids = {}) {
  switch (result.error) {
    case "validation":
    case "invalid-id":
      return jsonError(result.message, 400);
    case "not-found":
      return notFound(`No application with id ${ids.applicationId}`);
    case "user-not-found":
      return notFound(`No user with id ${String(ids.userId)}`);
    case "job-posting-not-found":
      return notFound(`No job posting with id ${ids.jobPostingId}`);
    case "already-applied":
      return jsonError(ALREADY_APPLIED, 409);
  }
}

// Reads the request body as a plain object, from JSON or from form-data (so Postman works
// either way). Uploaded files are skipped. Returns null if the body is neither, or isn't
// a JSON object. Which fields are used, and their rules, is up to the Model.
async function readBody(request: Request): Promise<ApplicationData | null> {
  const type = request.headers.get("content-type") ?? "";
  try {
    if (type.includes("application/json")) {
      const body: unknown = await request.json();
      return body !== null && typeof body === "object" && !Array.isArray(body)
        ? (body as ApplicationData)
        : null;
    }
    const formData = await request.formData();
    const fields: ApplicationData = {};
    for (const [key, value] of formData) {
      if (typeof value === "string") fields[key] = value;
    }
    return fields;
  } catch {
    return null; // not valid JSON, or not form-data (e.g. an empty or plain-text body)
  }
}

// POST /api/jobs/{id}/applications (graduates only): the logged-in user applies to job posting {id}.
// "Self": the applicant is ALWAYS the logged-in user — a userId in the body is ignored — and a new
// application is always "pending" (a status in the body is ignored too: only an admin changes it).
// The job posting id comes ONLY from the URL. No body is needed. Not to your own posting (403, Q46).
// 201 with the new application, 404 if the posting doesn't exist, or 409 if already applied.
export const createForJob = async (request: Request, { params }: IdParams) => {
  const { id } = await params;
  const viewer = requestUser(request);
  if (!viewer) return loginRequired(); // the route's auth step already answered this; never reached

  // Question 46: a graduate may not apply to their OWN job posting → 403
  // (the 404 guard has already checked that the posting exists; an invalid id is answered below)
  const posting = await JobPostingModel.getJobPostingById(id);
  if (!("error" in posting) && !canApplyTo(viewer, posting.jobPosting)) return notAllowed();

  const result = await ApplicationModel.createApplication({ userId: viewer.id, jobPostingId: id });
  if ("error" in result) return errorResponse(result, { userId: viewer.id, jobPostingId: id });
  return NextResponse.json(result.application, { status: 201 });
};

// GET /api/jobs/{id}/applications: the applications to job posting {id}, newest first.
// 200 (an empty array if the posting has none), 400 for an invalid id, or 404 if the posting doesn't exist.
// Who: an admin, or the posting's owner (Q47) — 403 for anyone else.
export const getAllForJob = async (request: Request, { params }: IdParams) => {
  const { id } = await params;
  const posting = await JobPostingModel.getJobPostingById(id);
  if (!("error" in posting) && !canSeeApplicants(requestUser(request), posting.jobPosting)) return notAllowed();
  const result = await ApplicationModel.getApplicationsByJobPostingId(id);
  if ("error" in result) return errorResponse(result, { jobPostingId: id });
  return NextResponse.json(result.applications);
};

// GET /api/users/{id}/applications: user {id}'s applications, newest first.
// 200 (an empty array if the user has none), 400 for an invalid id, or 404 if the user doesn't exist.
export const getAllForUser = async (request: Request, { params }: IdParams) => {
  const { id } = await params;
  if (!canSeeApplicationsOf(requestUser(request), Number(id))) return notAllowed(); // own, or an admin
  const result = await ApplicationModel.getApplicationsByUserId(id);
  if ("error" in result) return errorResponse(result, { userId: id });
  return NextResponse.json(result.applications);
};

// GET /api/applications (logged in): an admin gets every application, a graduate only their own,
// newest first (an empty array if there are none). 200.
export const getAll = async (request: Request) => {
  const viewer = requestUser(request);
  if (!viewer) return loginRequired(); // the route's auth step already answered this; never reached
  if (canSeeAllApplications(viewer)) {
    const { applications } = await ApplicationModel.getAllApplications();
    return NextResponse.json(applications);
  }
  const own = await ApplicationModel.getApplicationsByUserId(viewer.id);
  return "error" in own ? NextResponse.json([]) : NextResponse.json(own.applications);
};

// GET /api/applications/{id}: returns the application (200), 400 for an invalid id, or 404.
export const getById = async (request: Request, { params }: IdParams) => {
  const { id } = await params;
  const result = await ApplicationModel.getApplicationById(id);
  if ("error" in result) return errorResponse(result, { applicationId: id });
  if (!canSeeApplication(requestUser(request), result.application)) return notAllowed(); // own, or an admin
  return NextResponse.json(result.application);
};

// PATCH /api/applications/{id}: changes ONLY the status (JSON or form-data). Anything else in the
// body (userId, jobPostingId, id, …) is ignored: an application's user and posting never change.
// 200 with the updated application, 400 for an invalid id or a missing / invalid status, or 404.
// Who: an admin, or the owner of the posting the application is for (Q47) — 403 for anyone else.
export const updateStatus = async (request: Request, { params }: IdParams) => {
  const { id } = await params;
  const found = await ApplicationModel.getApplicationById(id);
  if ("error" in found) return errorResponse(found, { applicationId: id });
  const posting = await JobPostingModel.getJobPostingById(found.application.jobPostingId);
  if ("error" in posting || !canChangeApplicationStatus(requestUser(request), posting.jobPosting)) return notAllowed();

  const body = await readBody(request);
  if (body === null) return jsonError(BAD_BODY, 400);

  const result = await ApplicationModel.updateApplicationStatus(id, body.status);
  if ("error" in result) return errorResponse(result, { applicationId: id });
  return NextResponse.json(result.application);
};

// DELETE /api/applications/{id}: removes the application. 204 with no body, 400 for an invalid id, or 404.
const remove = async (request: Request, { params }: IdParams) => {
  const { id } = await params;
  const found = await ApplicationModel.getApplicationById(id);
  if ("error" in found) return errorResponse(found, { applicationId: id });
  if (!canWithdrawApplication(requestUser(request), found.application)) return notAllowed(); // own, or an admin

  const result = await ApplicationModel.deleteApplication(id);
  if (typeof result === "object") return errorResponse(result, { applicationId: id });
  if (!result) return notFound(`No application with id ${id}`);
  return new NextResponse(null, { status: 204 });
};

// "delete" is a reserved word, so the function is named remove and exported as delete:
// callers use ApiApplicationController.delete(request, context).
export { remove as delete };
