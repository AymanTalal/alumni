"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as ApplicationController from "@/lib/controllers/ApplicationController";
import * as JobPostingController from "@/lib/controllers/JobPostingController";
import * as MeController from "@/lib/controllers/MeController";
import { changePhoto, PHOTO_MESSAGES, removePhoto } from "@/lib/controllers/photos";
import { requireLogin } from "@/lib/middleware/auth";
import type { PhotoFormState } from "@/lib/views/me/PhotoForm";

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

// The photo shows in the header on every page, on /me, /users and the people cards: refresh them all
const refreshPhoto = () => revalidatePath("/", "layout");

// Upload MY profile photo (the "photo" file). The rules — who, the file's real bytes, at most 2 MB,
// the old photo removed from Cloudinary after the new one is saved — are in lib/controllers/photos.ts.
export async function uploadPhotoAction(_state: PhotoFormState, formData: FormData): Promise<PhotoFormState> {
  const viewer = await requireLogin("/me/edit");
  const result = await changePhoto(viewer, viewer.id, formData.get("photo"));
  const done = Date.now();
  if ("photoUrl" in result) {
    refreshPhoto();
    return { message: "Your new photo is saved.", done };
  }
  switch (result.error) {
    case "invalid":
      return { error: result.message, done };
    case "not-configured":
      return { error: PHOTO_MESSAGES.notConfigured, done };
    case "upload-failed":
      return { error: PHOTO_MESSAGES.uploadFailed, done };
    default:
      return { error: "We couldn't change your photo. Please reload the page and try again.", done };
  }
}

// Remove MY profile photo (back to initials)
export async function removePhotoAction(): Promise<PhotoFormState> {
  const viewer = await requireLogin("/me/edit");
  const result = await removePhoto(viewer, viewer.id);
  const done = Date.now();
  if ("error" in result) return { error: "We couldn't remove your photo. Please reload the page and try again.", done };
  refreshPhoto();
  return { message: result.removed ? "Your photo is removed. Your initials show instead." : "You have no photo.", done };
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
