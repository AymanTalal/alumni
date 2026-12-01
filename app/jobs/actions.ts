"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireLogin } from "@/lib/middleware/auth";
import * as ApplicationController from "@/lib/controllers/ApplicationController";
import * as JobPostingController from "@/lib/controllers/JobPostingController";
import type { ApplicationFormState } from "@/lib/views/applications/ApplicationCreateForm";
import type { DeleteApplicationState } from "@/lib/views/applications/DeleteApplicationButton";
import type { DeleteJobPostingState } from "@/lib/views/jobs/DeleteJobPostingButton";
import type { JobPostingFormState } from "@/lib/views/jobs/JobPostingCreateForm";

// Server Actions for the job posting pages: create, update and delete a posting, and add,
// change the status of, and remove an application on a posting's page. The status and remove
// actions are also used by the /applications page (app/applications/page.tsx).
// When one of the forms is submitted, the browser sends a POST to the page it's on
// and Next.js runs the matching function here on the server.
// No data logic in this file: each action reads the form, calls JobPostingController or
// ApplicationController (which call the Models, where the rules live), and returns the result or redirects.
// Every action first asks who is logged in (requireLogin: a guest goes to /login and comes back);
// the controller then checks the permission (lib/auth/permissions.ts) — the forms aren't the rule.

// Reads one text field as typed ("" if it was left empty).
function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

// Reads one field, or undefined if it wasn't sent or was left empty (e.g. no user chosen).
function field(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" && value !== "" ? value : undefined;
}

// ---- Job postings ----------------------------------------------------------------------------

// Create (the form on /jobs/new). The JobPosting Model trims both fields; an empty company is saved
// as "no company".
export async function createJobPostingAction(
  _previousState: JobPostingFormState,
  formData: FormData,
): Promise<JobPostingFormState> {
  const values = { title: text(formData, "title"), company: text(formData, "company") };

  const viewer = await requireLogin("/jobs/new"); // a guest goes to /login
  const result = await JobPostingController.create(viewer, values);

  // Validation failed (e.g. an empty title): show the error and keep what was typed
  if ("error" in result) {
    return { error: result.error, values };
  }

  // Success: refresh /jobs so the new posting appears in the list, then go to its page
  revalidatePath("/jobs");
  redirect(`/jobs/${result.jobPosting.id}`);
}

// Update (the "Edit job posting" form on /jobs/{id}/edit). jobPostingId is bound by the form.
// Changes title and company; a cleared company removes it.
export async function updateJobPostingAction(
  jobPostingId: number,
  _previousState: JobPostingFormState,
  formData: FormData,
): Promise<JobPostingFormState> {
  const values = { title: text(formData, "title"), company: text(formData, "company") };

  const viewer = await requireLogin(`/jobs/${jobPostingId}/edit`);
  const result = await JobPostingController.update(viewer, jobPostingId, values);

  // Validation failed or the posting no longer exists: show the error and keep what was typed
  if ("error" in result) {
    return { error: result.error, values };
  }

  // Success: refresh the pages that show this posting, then go to its page
  revalidatePath("/jobs");
  revalidatePath(`/jobs/${jobPostingId}`);
  redirect(`/jobs/${jobPostingId}`);
}

// Delete (the "Delete" buttons on /jobs, /jobs/{id} and /jobs/{id}/edit). jobPostingId is bound by
// the button. The database also deletes the posting's applications (ON DELETE CASCADE).
// (The form also passes the previous state and the form data, but delete doesn't need them.)
export async function deleteJobPostingAction(jobPostingId: number): Promise<DeleteJobPostingState> {
  const viewer = await requireLogin(`/jobs/${jobPostingId}`);
  const result = await JobPostingController.delete(viewer, jobPostingId);

  // The posting doesn't exist (e.g. already deleted elsewhere): show a message by the button
  if ("error" in result) {
    return { error: result.error };
  }

  // Success: refresh the list (and the users' pages, which listed its applications) and go to it
  revalidatePath("/jobs");
  revalidatePath("/users/[id]", "page");
  redirect("/jobs");
}

// ---- Applications (the Applications section on /jobs/{id}) -----------------------------------

// Apply (the "Apply" button on /jobs/{id}, graduates only). jobPostingId is bound by the form.
// (The form also passes its previous state and the form data; applying needs neither.)
export async function createApplicationAction(jobPostingId: number): Promise<ApplicationFormState> {
  // "Self": the applicant is the logged-in user; the form sends no user (and one would be ignored)
  const viewer = await requireLogin(`/jobs/${jobPostingId}`);
  const result = await ApplicationController.createForJob(viewer, jobPostingId);

  // Not a graduate, the posting is gone, or already applied: show the error in the form
  if ("error" in result) {
    return { error: result.error };
  }

  // Success: refresh this posting's page, the applicant's page and /applications
  revalidatePath(`/jobs/${jobPostingId}`);
  revalidatePath(`/users/${result.application.userId}`);
  revalidatePath("/applications");
  return { message: "You applied to this job posting." };
}

// Change the status (the status form in each row, on /jobs/{id} and on /applications).
// applicationId is bound by the form.
export async function updateApplicationStatusAction(
  applicationId: number,
  _previousState: ApplicationFormState,
  formData: FormData,
): Promise<ApplicationFormState> {
  const viewer = await requireLogin("/applications");
  const result = await ApplicationController.updateStatus(viewer, applicationId, field(formData, "status"));

  // Status not allowed, or the application no longer exists: show the error by the form
  if ("error" in result) {
    return { error: result.error };
  }

  // Success: refresh the posting's page, the applicant's page and /applications
  revalidatePath(`/jobs/${result.application.jobPostingId}`);
  revalidatePath(`/users/${result.application.userId}`);
  revalidatePath("/applications");
  return {};
}

// Remove (the "Remove" button in each row, on /jobs/{id} and on /applications).
// applicationId is bound by the button.
// (The form also passes the previous state and the form data, but delete doesn't need them.)
export async function deleteApplicationAction(
  applicationId: number,
): Promise<DeleteApplicationState> {
  const viewer = await requireLogin("/applications");
  const result = await ApplicationController.delete(viewer, applicationId);

  // The application doesn't exist (e.g. already removed elsewhere): show a message by the button
  if ("error" in result) {
    return { error: result.error };
  }

  // Success: refresh the job posting pages, the users' pages that listed it and /applications
  revalidatePath("/jobs/[id]", "page");
  revalidatePath("/users/[id]", "page");
  revalidatePath("/applications");
  return {};
}
