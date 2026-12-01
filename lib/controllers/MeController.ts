// "Me" Controller for the page side: the personal area /me (My profile, edit, password, My
// applications, My job postings). Every function takes the logged-in `viewer` — the pages and Server
// Actions get it from the login cookie (requireLogin) — and reads or changes ONLY that account: no id
// from a URL or a form is ever used to choose whose data it is. Rules: the Models and
// lib/auth/permissions.ts. Messages in the BRAND.md voice.

import * as ApplicationModel from "@/lib/models/application";
import * as JobPostingModel from "@/lib/models/jobPosting";
import * as UserModel from "@/lib/models/user";
import type { Account } from "@/lib/models/user";
import { clientMessageFor, PAGE_ERROR } from "./databaseErrors";

export type FieldsResult = { fields: Record<string, string> } | { error: string };

// My profile (my own row; undefined if the account was just deleted)
export const profile = (viewer: Account) => UserModel.getUserById(viewer.id);

// Edit my profile: name, department, city, graduation year (never the email, role or password)
export async function updateProfile(viewer: Account, input: UserModel.RegisterInput): Promise<{ ok: true } | FieldsResult> {
  try {
    const result = await UserModel.updateOwnProfile(viewer.id, input);
    if ("user" in result) return { ok: true };
    if (result.error === "validation") return { fields: result.fields };
    return { error: "We couldn't find your account. Please log in again." };
  } catch (error) {
    return { error: clientMessageFor(error) ?? PAGE_ERROR };
  }
}

// Change my password (the current one must be right; the sign-up rules for the new one)
export async function changePassword(viewer: Account, input: UserModel.RegisterInput): Promise<{ ok: true } | FieldsResult> {
  try {
    const result = await UserModel.changePassword(viewer.id, input);
    return "changed" in result ? { ok: true } : { fields: result.fields };
  } catch (error) {
    return { error: clientMessageFor(error) ?? PAGE_ERROR };
  }
}

// My applications, each with its job posting
export async function applications(viewer: Account) {
  const result = await ApplicationModel.getApplicationsWithJobPostingsByUserId(viewer.id);
  return "error" in result ? [] : result.applications;
}

// My job postings (with applications counts) and their applicants (the owner may see them — Q47)
export async function jobPostings(viewer: Account) {
  const [postings, applicants] = await Promise.all([
    JobPostingModel.getJobPostingsForAdmin(viewer.id),
    ApplicationModel.getApplicationsToPostingsOf(viewer.id),
  ]);
  return postings.map((posting) => ({
    ...posting,
    applicants: applicants.filter((application) => application.jobPostingId === posting.id),
  }));
}
