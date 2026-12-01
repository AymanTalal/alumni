// Application Controller for the page (view) side: the Applications sections on /jobs/{id} and
// /users/{id}, and their Server Actions.
// No Request / NextResponse here: functions take plain arguments, call the Application Model,
// and return plain result objects ({ application(s) } or { error }) that a page.tsx can render.
// It never stores data itself and has no rules of its own: the rules live in the Application Model
// (validateApplication, validateStatus), and this controller only turns the Model's results into messages.

import {
  canApply,
  canApplyTo,
  canChangeApplicationStatus,
  canSeeAllApplications,
  canWithdrawApplication,
} from "@/lib/auth/permissions";
import * as ApplicationModel from "@/lib/models/application";
import * as JobPostingModel from "@/lib/models/jobPosting";
import type { Account } from "@/lib/models/user";
import type {
  Application,
  ApplicationError,
  ApplicationWithDetails,
  ApplicationWithJobPosting,
  ApplicationWithUser,
} from "@/lib/models/application";
import { clientMessageFor, PAGE_ERROR } from "./databaseErrors";
import { NOT_ALLOWED, withPageMessages } from "./pageMessages";

export type ApplicationResult = { application: Application } | { error: string };
export type DeleteResult = { id: number } | { error: string };

// The statuses an application can have, for the pages' dropdowns (the list itself lives in the Model)
export const STATUSES = ApplicationModel.APPLICATION_STATUSES;

// Same text as the JSON API's 409 answer
export const ALREADY_APPLIED = "User already applied to this job posting";

// Turns a problem reported by the Model into the message the page shows
function messageFor(result: ApplicationError): string {
  return result.error === "already-applied" ? ALREADY_APPLIED : result.message;
}

// Runs a database call; a database error becomes an { error } result the page can show
// (a clear message if the data caused it, a friendly generic one otherwise).
async function safely<T>(action: () => Promise<T>): Promise<T | { error: string }> {
  try {
    return await action();
  } catch (error) {
    return { error: clientMessageFor(error) ?? PAGE_ERROR };
  }
}

// User userId applies to job posting jobPostingId (status "pending"). Returns { application }, or
// { error } if no user was chosen, the user or posting doesn't exist, the user already applied, or saving failed.
// Apply: graduates only, and only for themselves ("self") — the applicant is always `viewer`; a new
// application is always pending.
// Question 46: never to their own job posting.
export const OWN_POSTING = "You can't apply to your own job posting.";
async function createForJobForModel(viewer: Account, jobPostingId: number | string): Promise<ApplicationResult> {
  if (!canApply(viewer)) return { error: NOT_ALLOWED };
  return safely(async () => {
    const posting = await JobPostingModel.getJobPostingById(jobPostingId);
    if ("error" in posting) return { error: posting.message };
    if (!canApplyTo(viewer, posting.jobPosting)) return { error: OWN_POSTING };
    const result = await ApplicationModel.createApplication({ userId: viewer.id, jobPostingId });
    return "error" in result ? { error: messageFor(result) } : { application: result.application };
  });
}

// The applications to one job posting, each with its applicant's name and email, newest first.
// Returns { error } if the id is invalid or the posting doesn't exist.
export async function getAllForJob(
  jobPostingId: number | string,
): Promise<{ applications: ApplicationWithUser[] } | { error: string }> {
  const result = await ApplicationModel.getApplicationsWithUsersByJobPostingId(jobPostingId);
  return "error" in result ? { error: messageFor(result) } : result;
}

// One user's applications, each with the job posting's title and company, newest first.
// Returns { error } if the id is invalid or the user doesn't exist.
export async function getAllForUser(
  userId: number | string,
): Promise<{ applications: ApplicationWithJobPosting[] } | { error: string }> {
  const result = await ApplicationModel.getApplicationsWithJobPostingsByUserId(userId);
  return "error" in result ? { error: messageFor(result) } : result;
}

// Every application, each with its applicant's name and email and its job posting's title and
// company, newest first. (A database error here is shown by Next.js's error page.)
// The /applications list: an admin sees every application, a graduate only their own.
export async function getAll(viewer: Account): Promise<{ applications: ApplicationWithDetails[] }> {
  return ApplicationModel.getAllApplicationsWithDetails(canSeeAllApplications(viewer) ? undefined : viewer.id);
}

// How many applications each job posting has (job posting id → count), for the job cards. Only
// numbers, no names, so guests may see them too.
export async function countsByJobPosting(): Promise<Record<number, number>> {
  const { applications } = await ApplicationModel.getAllApplications();
  const counts: Record<number, number> = {};
  for (const application of applications) {
    counts[application.jobPostingId] = (counts[application.jobPostingId] ?? 0) + 1;
  }
  return counts;
}

// Changes only the status. Returns { application } on success, or { error } if the id is invalid,
// the application doesn't exist, the status isn't allowed, or saving failed.
// An admin, or the owner of the posting the application is for (Q47) — needs the application and
// its posting.
async function updateStatusForModel(
  viewer: Account,
  id: number | string,
  status: string | undefined,
): Promise<ApplicationResult> {
  return safely(async () => {
    const found = await ApplicationModel.getApplicationById(id);
    if ("error" in found) return { error: messageFor(found) };
    const posting = await JobPostingModel.getJobPostingById(found.application.jobPostingId);
    if ("error" in posting || !canChangeApplicationStatus(viewer, posting.jobPosting)) return { error: NOT_ALLOWED };
    const result = await ApplicationModel.updateApplicationStatus(id, status);
    return "error" in result ? { error: messageFor(result) } : { application: result.application };
  });
}

// Deletes the application. Returns { id } on success,
// or { error } if the id is invalid, there is none, or deleting failed.
// Withdraw: the applicant themselves, or an admin ("own" rule — needs the application).
async function remove(viewer: Account, id: number | string): Promise<DeleteResult> {
  return safely(async () => {
    const found = await ApplicationModel.getApplicationById(id);
    if ("error" in found) return { error: messageFor(found) };
    if (!canWithdrawApplication(viewer, found.application)) return { error: NOT_ALLOWED };
    const result = await ApplicationModel.deleteApplication(id);
    if (typeof result === "object") return { error: result.message };
    return result ? { id: Number(id) } : { error: `Application with id "${id}" not found` };
  });
}

// "delete" is a reserved word, so the function is named remove and exported as delete:
// callers use ApplicationController.delete(id).
// The page wording (BRAND.md voice) for the messages people see: the Models and the JSON API keep
// their own exact messages (lib/controllers/pageMessages.ts).
export const createForJob = withPageMessages(createForJobForModel);
export const updateStatus = withPageMessages(updateStatusForModel);
const removeForPage = withPageMessages(remove);
export { removeForPage as delete };
