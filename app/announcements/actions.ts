"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireLogin } from "@/lib/middleware/auth";
import * as AnnouncementController from "@/lib/controllers/AnnouncementController";
import type { AnnouncementFormState } from "@/lib/views/announcements/AnnouncementCreateForm";
import type { DeleteAnnouncementState } from "@/lib/views/announcements/DeleteAnnouncementButton";

// Server Actions for the announcement pages: create, update and delete.
// When one of the forms is submitted, the browser sends a POST to the page it's on
// and Next.js runs the matching function here on the server.
// No data logic in this file: each action reads the form, calls AnnouncementController
// (which validates and calls the Announcement Model), and returns the result or redirects.
// Every action first asks who is logged in (requireLogin: a guest goes to /login and comes back);
// the controller then checks the permission (lib/auth/permissions.ts) — the forms aren't the rule.

// Create: empty optional fields are left out, like when they aren't sent to the API.
function field(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

// Reads one text field as typed ("" if it was left empty).
function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

// Create (the "Post an announcement" form on /announcements/new).
export async function createAnnouncementAction(
  _previousState: AnnouncementFormState,
  formData: FormData,
): Promise<AnnouncementFormState> {
  const values = {
    title: field(formData, "title"),
    content: field(formData, "content"),
    author: field(formData, "author"),
  };

  const viewer = await requireLogin("/announcements/new"); // a guest goes to /login
  const result = await AnnouncementController.create(viewer, values);

  // Validation failed (e.g. "title" or "content" missing): show the error and keep what was typed
  if ("error" in result) {
    return { error: result.error, values };
  }

  // Success: refresh /announcements so the new announcement appears in the list, then go to its
  // page (the form is on its own page, /announcements/new, like /users/new and /jobs/new)
  revalidatePath("/announcements");
  redirect(`/announcements/${result.announcement.id}`);
}

// Update (the "Edit announcement" form on /announcements/{id}/edit). announcementId is bound
// by the form. Changes title, content and author. A cleared author is saved as ""
// (like sending it empty to PATCH /api/announcements/{id}).
export async function updateAnnouncementAction(
  announcementId: number,
  _previousState: AnnouncementFormState,
  formData: FormData,
): Promise<AnnouncementFormState> {
  const values = {
    title: text(formData, "title"),
    content: text(formData, "content"),
    author: text(formData, "author"),
  };

  const viewer = await requireLogin(`/announcements/${announcementId}/edit`);
  const result = await AnnouncementController.update(viewer, announcementId, values);

  // Validation failed or the announcement no longer exists: show the error and keep what was typed
  if ("error" in result) {
    return { error: result.error, values };
  }

  // Success: refresh the pages that show this announcement, then go to its page
  revalidatePath("/announcements");
  revalidatePath(`/announcements/${announcementId}`);
  redirect(`/announcements/${announcementId}`);
}

// Delete (the "Delete" buttons on /announcements and /announcements/{id}).
// announcementId is bound by the button.
// (The form also passes the previous state and the form data, but delete doesn't need them.)
export async function deleteAnnouncementAction(
  announcementId: number,
): Promise<DeleteAnnouncementState> {
  const viewer = await requireLogin(`/announcements/${announcementId}`);
  const result = await AnnouncementController.delete(viewer, announcementId);

  // The announcement doesn't exist (e.g. already deleted elsewhere): show a message by the button
  if ("error" in result) {
    return { error: result.error };
  }

  // Success: refresh the list and go to it
  revalidatePath("/announcements");
  redirect("/announcements");
}
