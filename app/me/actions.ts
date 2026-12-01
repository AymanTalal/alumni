"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as ApplicationController from "@/lib/controllers/ApplicationController";
import * as JobPostingController from "@/lib/controllers/JobPostingController";
import * as MeController from "@/lib/controllers/MeController";
import { requireLogin } from "@/lib/middleware/auth";

// Server Actions of the personal area /me. Each one first asks WHO is logged in (requireLogin: a guest
// goes to /login and comes back) and then works on THAT account only — the forms send no user id, and
// an id sent anyway is never used to choose whose data it is. The controllers check the rules again
// (lib/auth/permissions.ts): withdraw only your own application, edit / delete only your own posting,
// change the status only of applications to your own posting. No data logic here.

export type MeFormState = {
  fields?: Record<string, string>;
  error?: string;
  message?: string;
  values?: Record<string, string>;
};

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

const refresh = () => revalidatePath("/me", "layout");

// Edit my profile (name, department, city, graduation year). After an error the form keeps what was
// typed; on success back to /me.
export async function updateProfileAction(_state: MeFormState, formData: FormData): Promise<MeFormState> {
  const viewer = await requireLogin("/me/edit");
  const values = {
    name: text(formData, "name"),
    department: text(formData, "department"),
    city: text(formData, "city"),
    graduationYear: text(formData, "graduationYear"),
  };
  const result = await MeController.updateProfile(viewer, values);
  if ("fields" in result) return { fields: result.fields, values };
  if ("error" in result) return { error: result.error, values };
  refresh();
  revalidatePath(`/users/${viewer.id}`);
  redirect("/me");
}

// Change my password. The three password fields never come back filled in.
export async function changePasswordAction(_state: MeFormState, formData: FormData): Promise<MeFormState> {
  const viewer = await requireLogin("/me");
  const result = await MeController.changePassword(viewer, {
    currentPassword: text(formData, "currentPassword"),
    newPassword: text(formData, "newPassword"),
    confirmPassword: text(formData, "confirmPassword"),
  });
  if ("fields" in result) return { fields: result.fields };
  if ("error" in result) return { error: result.error };
  return { message: "Your password is changed. Use the new one next time you log in." };
}

// Withdraw one of MY applications (the controller refuses anyone else's)
export async function withdrawApplicationAction(applicationId: number): Promise<{ error?: string }> {
  const viewer = await requireLogin("/me/applications");
  const result = await ApplicationController.delete(viewer, applicationId);
  if ("error" in result) return { error: result.error };
  refresh();
  revalidatePath("/applications");
  return {};
}

// Delete one of MY job postings (the owner or an admin — checked by the controller)
export async function deleteJobPostingAction(jobPostingId: number): Promise<{ error?: string }> {
  const viewer = await requireLogin("/me/jobs");
  const result = await JobPostingController.delete(viewer, jobPostingId);
  if ("error" in result) return { error: result.error };
  refresh();
  revalidatePath("/jobs");
  return {};
}

// Accept / reject an applicant to one of MY postings (Q47 — checked by the controller)
export async function updateApplicationStatusAction(
  applicationId: number,
  _state: { error?: string; message?: string },
  formData: FormData,
): Promise<{ error?: string; message?: string }> {
  const viewer = await requireLogin("/me/jobs");
  const result = await ApplicationController.updateStatus(viewer, applicationId, text(formData, "status"));
  if ("error" in result) return { error: result.error };
  refresh();
  return {};
}
