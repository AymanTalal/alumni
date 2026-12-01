"use server";

import { revalidatePath } from "next/cache";
import * as AdminController from "@/lib/controllers/AdminController";
import * as AnnouncementController from "@/lib/controllers/AnnouncementController";
import * as ApplicationController from "@/lib/controllers/ApplicationController";
import * as JobPostingController from "@/lib/controllers/JobPostingController";
import * as UserController from "@/lib/controllers/UserController";
import { requireAdmin } from "@/lib/middleware/auth";

// Server Actions of the admin panel (/admin/...). Every action checks the ADMIN ROLE ITSELF first
// (requireAdmin: a guest goes to /login, anyone else gets the 403 page) — a form that isn't shown can
// still be posted — and then the controller asks lib/auth/permissions.ts again (e.g. never your own
// admin role, never yourself, never the last admin). No data logic here. After a change the panel's
// pages are refreshed (revalidatePath of the /admin layout), and the visitor stays on the page.

export type AdminFormState = { error?: string; message?: string };

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

const refresh = () => revalidatePath("/admin", "layout");

// Users: change the role (graduate ↔ admin)
export async function changeRoleAction(userId: number, _state: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const viewer = await requireAdmin("/admin/users");
  const result = await UserController.changeRole(viewer, userId, text(formData, "role"));
  if ("error" in result) return { error: result.error };
  refresh();
  revalidatePath(`/users/${userId}`);
  return { message: result.account.role === "admin" ? "Now an admin." : "Now a graduate." };
}

// Users: delete (never yourself, never the last admin)
export async function deleteUserAction(userId: number): Promise<AdminFormState> {
  const viewer = await requireAdmin("/admin/users");
  const result = await UserController.delete(viewer, userId);
  if ("error" in result) return { error: result.error };
  refresh();
  revalidatePath("/users");
  return {};
}

// Job postings: set or change the owner ("" = no owner)
export async function setOwnerAction(jobPostingId: number, _state: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const viewer = await requireAdmin("/admin/jobs");
  const result = await AdminController.setOwner(viewer, jobPostingId, text(formData, "ownerId"));
  if ("error" in result) return result;
  refresh();
  revalidatePath(`/jobs/${jobPostingId}`);
  return result;
}

// Job postings: delete (its applications go with it)
export async function deleteJobPostingAction(jobPostingId: number): Promise<AdminFormState> {
  const viewer = await requireAdmin("/admin/jobs");
  const result = await JobPostingController.delete(viewer, jobPostingId);
  if ("error" in result) return { error: result.error };
  refresh();
  revalidatePath("/jobs");
  return {};
}

// Applications: change the status
export async function updateApplicationStatusAction(applicationId: number, _state: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const viewer = await requireAdmin("/admin/applications");
  const result = await ApplicationController.updateStatus(viewer, applicationId, text(formData, "status"));
  if ("error" in result) return { error: result.error };
  refresh();
  revalidatePath("/applications");
  return {};
}

// Applications: remove
export async function deleteApplicationAction(applicationId: number): Promise<AdminFormState> {
  const viewer = await requireAdmin("/admin/applications");
  const result = await ApplicationController.delete(viewer, applicationId);
  if ("error" in result) return { error: result.error };
  refresh();
  revalidatePath("/applications");
  return {};
}

// Announcements: delete (creating and editing use the announcement forms, admin only)
export async function deleteAnnouncementAction(announcementId: number): Promise<AdminFormState> {
  const viewer = await requireAdmin("/admin/announcements");
  const result = await AnnouncementController.delete(viewer, announcementId);
  if ("error" in result) return { error: result.error };
  refresh();
  revalidatePath("/announcements");
  return {};
}
