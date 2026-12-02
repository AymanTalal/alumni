// WHO MAY DO WHAT — the permissions table of ddd.md ("Users, roles and permissions"), written ONCE.
// The API middleware (lib/middleware/auth.ts), the API and page controllers, the pages and the
// Server Actions all ask these functions; the views only use their answers to hide buttons.
// "The rule is written once. The button is not the rule": hiding a button protects nothing — the
// server asks these same functions before it changes anything.
//
//   viewer = the logged-in account, or null for a guest (not logged in; a guest isn't stored)
//   "own"  = only their own record;  "self" = the applicant is always the logged-in user
//
// | action                                 | guest | graduate              | admin |
// | see job postings, announcements        | yes   | yes                   | yes   |
// | see users                              | no    | yes                   | yes   |
// | sign up                                | yes   | no                    | yes   |
// | add a person (/users/new)              | no    | no                    | yes   |
// | change a profile                       | no    | own                   | yes   |
// | delete a user                          | no    | no                    | yes (not themselves) |
// | change a role (graduate ↔ admin)       | no    | no                    | yes (not their own admin role) |
// | use the admin panel (/admin)           | no    | no                    | yes   |
// | post a job                             | no    | own (they own it)     | yes   |
// | edit / delete a job posting            | no    | own                   | yes (also ownerless ones) |
// | apply to a job                         | no    | self, not to their own posting (Q46) | no |
// | set or change a posting's owner        | no    | no                    | yes   |
// | see a posting's applicants             | no    | own posting (Q47)     | yes   |
// | see applications                       | no    | own                   | all   |
// | withdraw (delete) an application       | no    | own                   | yes   |
// | change an application's status         | no    | own posting (Q47)     | yes   |
// | see and edit their own account (/me)   | no    | yes (not role/email)  | yes   |
// | post, edit, delete an announcement     | no    | no                    | yes   |
// (The rows not on the Week 10 slide are "Proposal — for review" in ddd.md.)
// THE LAST ADMIN can never be removed (demoted or deleted): that needs the database, so it is checked
// by the User Model inside a transaction (setUserRole, deleteUser) — question 48.

import type { Account } from "@/lib/models/user";

export type Viewer = Account | null;

const isAdmin = (viewer: Viewer) => viewer?.role === "admin";
const isSelf = (viewer: Viewer, userId: number) => viewer !== null && viewer.id === userId;

// People
export const canSeeUsers = (viewer: Viewer) => viewer !== null;
export const canSignUp = (viewer: Viewer) => viewer === null || isAdmin(viewer);
export const canAddUser = (viewer: Viewer) => isAdmin(viewer);
export const canEditUser = (viewer: Viewer, userId: number) => isAdmin(viewer) || isSelf(viewer, userId);
// A profile photo: the user themself, or an admin (upload, replace or remove)
export const canChangePhoto = (viewer: Viewer, userId: number) => isAdmin(viewer) || isSelf(viewer, userId);
// An admin, but never themselves (so an admin can't lock themselves out by mistake)
export const canDeleteUser = (viewer: Viewer, userId: number) => isAdmin(viewer) && !isSelf(viewer, userId);
// An admin; but an admin can't take away their OWN admin role
export const canChangeRole = (viewer: Viewer, userId: number, role: string) =>
  isAdmin(viewer) && !(isSelf(viewer, userId) && role !== "admin");

// The admin panel (/admin and its pages, and its Server Actions)
export const canUseAdmin = (viewer: Viewer) => isAdmin(viewer);

// Job postings (createdBy undefined = no owner: only an admin may change it)
export const canPostJob = (viewer: Viewer) => viewer !== null;
export const canPostJobFor = (viewer: Viewer, ownerId: number) => isAdmin(viewer) || isSelf(viewer, ownerId);
export const canEditJobPosting = (viewer: Viewer, jobPosting: { createdBy?: number }) =>
  isAdmin(viewer) || (jobPosting.createdBy !== undefined && isSelf(viewer, jobPosting.createdBy));
// Only an admin sets or changes the owner after a posting is created (the admin panel)
export const canSetJobPostingOwner = (viewer: Viewer) => isAdmin(viewer);

// Applications
export const canApply = (viewer: Viewer) => viewer?.role === "graduate";
// Question 46 (decided): a graduate may NOT apply to their OWN job posting
export const canApplyTo = (viewer: Viewer, jobPosting: { createdBy?: number }) =>
  canApply(viewer) && !(jobPosting.createdBy !== undefined && isSelf(viewer, jobPosting.createdBy));
// Question 47 (decided, task 7): the posting's OWNER may see its applicants and change their status
const isOwnerOf = (viewer: Viewer, jobPosting: { createdBy?: number }) =>
  jobPosting.createdBy !== undefined && isSelf(viewer, jobPosting.createdBy);
export const canSeeApplicants = (viewer: Viewer, jobPosting: { createdBy?: number }) =>
  isAdmin(viewer) || isOwnerOf(viewer, jobPosting);
export const canSeeApplications = (viewer: Viewer) => viewer !== null;
export const canSeeAllApplications = (viewer: Viewer) => isAdmin(viewer);
export const canSeeApplicationsOf = (viewer: Viewer, userId: number) => isAdmin(viewer) || isSelf(viewer, userId);
export const canSeeApplication = (viewer: Viewer, application: { userId: number }) =>
  isAdmin(viewer) || isSelf(viewer, application.userId);
export const canWithdrawApplication = (viewer: Viewer, application: { userId: number }) =>
  isAdmin(viewer) || isSelf(viewer, application.userId);
// An admin, or the owner of the posting the application is for (accept / reject — never remove it:
// withdrawing is the applicant's, or an admin's)
export const canChangeApplicationStatus = (viewer: Viewer, jobPosting: { createdBy?: number }) =>
  isAdmin(viewer) || isOwnerOf(viewer, jobPosting);

// Your own account (/me and /api/me…): anyone logged in — always THEIR OWN record, the id comes from
// the login, never from a URL or a body
export const canUseOwnAccount = (viewer: Viewer) => viewer !== null;

// Announcements
export const canWriteAnnouncements = (viewer: Viewer) => isAdmin(viewer);
