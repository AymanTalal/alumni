// Admin Controller (page side): what the admin panel (/admin and its pages) shows, and the one change
// only the panel makes — setting a job posting's owner. Plain arguments in, plain results out; all
// data goes through the Models, and every change asks lib/auth/permissions.ts first. The other
// changes on the panel reuse the existing page controllers (UserController.changeRole / delete,
// JobPostingController.delete, ApplicationController.updateStatus / delete,
// AnnouncementController.delete), so each rule still lives in one place.
// The pages and the Server Actions check the admin role themselves too (requireAdmin).

import { canSetJobPostingOwner } from "@/lib/auth/permissions";
import * as AnnouncementModel from "@/lib/models/announcement";
import * as ApplicationModel from "@/lib/models/application";
import * as JobPostingModel from "@/lib/models/jobPosting";
import * as UserModel from "@/lib/models/user";
import type { Account } from "@/lib/models/user";
import { clientMessageFor, PAGE_ERROR } from "./databaseErrors";
import { NOT_ALLOWED, toPageMessage } from "./pageMessages";

const NEWEST = 5;

// The overview: the counts and the newest items of each kind (read-only)
export async function overview() {
  const [users, byRole, jobPostings, applicationsByStatus, announcements, newestUsers, newestJobPostings, applications, newestAnnouncements] =
    await Promise.all([
      UserModel.countUsers(),
      UserModel.countUsersByRole(),
      JobPostingModel.countJobPostings(),
      ApplicationModel.countApplicationsByStatus(),
      AnnouncementModel.countAnnouncements(),
      UserModel.getNewestUsers(NEWEST),
      JobPostingModel.getLatestJobPostings(NEWEST),
      ApplicationModel.getAllApplicationsWithDetails(),
      AnnouncementModel.getLatestAnnouncements(NEWEST),
    ]);
  return {
    counts: { users, ...byRole, jobPostings, applications: applicationsByStatus, announcements },
    newest: {
      users: newestUsers,
      jobPostings: newestJobPostings,
      applications: applications.applications.slice(0, NEWEST),
      announcements: newestAnnouncements,
    },
  };
}

// The users table, optionally searched by name or email
export const users = (search?: string) => UserModel.searchUsers(search);

// The job postings table (owner name, applications count) and everyone who can be chosen as owner
export async function jobPostings() {
  const [postings, people] = await Promise.all([JobPostingModel.getJobPostingsForAdmin(), UserModel.searchUsers()]);
  return { jobPostings: postings, people: people.map(({ id, name, email }) => ({ id, name, email })) };
}

export const applications = () => ApplicationModel.getAllApplicationsWithDetails();
export const announcements = () => AnnouncementModel.getAllAnnouncements();

// Sets or changes a posting's owner (an admin only). `ownerId` is the form's value: "" = no owner.
export async function setOwner(viewer: Account, jobPostingId: number, ownerId: string): Promise<{ message: string } | { error: string }> {
  if (!canSetJobPostingOwner(viewer)) return { error: toPageMessage(NOT_ALLOWED) };
  const owner = ownerId === "" ? null : /^\d+$/.test(ownerId) ? Number(ownerId) : NaN;
  if (Number.isNaN(owner)) return { error: "Choose a person, or No owner." };
  try {
    const result = await JobPostingModel.setJobPostingOwner(jobPostingId, owner);
    if ("jobPosting" in result) return { message: owner === null ? "The posting has no owner now." : "Owner saved." };
    if (result.error === "owner-not-found") return { error: "We couldn't find that person. They may have been deleted." };
    return { error: toPageMessage(result.message) };
  } catch (error) {
    return { error: clientMessageFor(error) ?? PAGE_ERROR };
  }
}
