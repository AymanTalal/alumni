// "Me" Controller for the JSON API side: your own account — PATCH /api/me (your profile),
// PUT /api/me/password, GET /api/me/applications and GET /api/me/jobs. (GET /api/me is in
// ApiAuthController.) Every route is LOGGED_IN (the auth middleware answers 401 first), and the account
// is ALWAYS the logged-in user from the token or cookie (requestUser) — never an id from the URL or the
// body, so nobody can read or change someone else's data through these routes. The rules live in the
// Models (updateOwnProfile, changePassword) and lib/auth/permissions.ts.

import { NextResponse } from "next/server";
import { canUseOwnAccount } from "@/lib/auth/permissions";
import { requestUser } from "@/lib/auth/requestUser";
import { loginRequired } from "@/lib/http/unauthorized";
import { validationFailed } from "@/lib/http/validationFailed";
import * as ApplicationModel from "@/lib/models/application";
import * as JobPostingModel from "@/lib/models/jobPosting";
import * as UserModel from "@/lib/models/user";

const BAD_BODY = "Request body must be JSON or form-data";

// The body as a plain object (JSON or form-data), or null if it is neither
async function readBody(request: Request): Promise<UserModel.RegisterInput | null> {
  const type = request.headers.get("content-type") ?? "";
  try {
    if (type.includes("application/json")) {
      const body: unknown = await request.json();
      return body !== null && typeof body === "object" && !Array.isArray(body) ? (body as UserModel.RegisterInput) : null;
    }
    const fields: UserModel.RegisterInput = {};
    for (const [key, value] of await request.formData()) if (typeof value === "string") fields[key] = value;
    return fields;
  } catch {
    return null;
  }
}

// The logged-in account (the route's auth step has already answered 401 for a guest)
const viewerOf = (request: Request) => {
  const viewer = requestUser(request);
  return viewer && canUseOwnAccount(viewer) ? viewer : null;
};

// PATCH /api/me: change your own name, department, city, graduationYear (only the fields sent; the
// sign-up rules). email, role, password, id in the body are ignored.
// 200 + your profile · 400 { error: "validation failed", fields } · 401
export const updateProfile = async (request: Request) => {
  const viewer = viewerOf(request);
  if (!viewer) return loginRequired();
  const body = await readBody(request);
  if (body === null) return NextResponse.json({ error: BAD_BODY }, { status: 400 });
  const result = await UserModel.updateOwnProfile(viewer.id, body);
  if ("user" in result) return NextResponse.json(result.user);
  if (result.error === "validation") return validationFailed(result.fields);
  return loginRequired(); // the account was deleted a moment ago
};

// PUT /api/me/password { currentPassword, newPassword, confirmPassword }: 204 · 400 (wrong current
// password, or the new one breaks the sign-up rules) · 401
export const changePassword = async (request: Request) => {
  const viewer = viewerOf(request);
  if (!viewer) return loginRequired();
  const body = await readBody(request);
  if (body === null) return NextResponse.json({ error: BAD_BODY }, { status: 400 });
  const result = await UserModel.changePassword(viewer.id, body);
  if ("error" in result) return validationFailed(result.fields);
  return new NextResponse(null, { status: 204 });
};

// GET /api/me/applications: YOUR applications, each with its job posting, newest first. 200 · 401
export const applications = async (request: Request) => {
  const viewer = viewerOf(request);
  if (!viewer) return loginRequired();
  const result = await ApplicationModel.getApplicationsWithJobPostingsByUserId(viewer.id);
  return NextResponse.json("error" in result ? [] : result.applications);
};

// GET /api/me/jobs: the postings YOU own, each with its applications count and its applicants
// (you may see them — Q47). 200 · 401
export const jobPostings = async (request: Request) => {
  const viewer = viewerOf(request);
  if (!viewer) return loginRequired();
  const [postings, applicants] = await Promise.all([
    JobPostingModel.getJobPostingsForAdmin(viewer.id),
    ApplicationModel.getApplicationsToPostingsOf(viewer.id),
  ]);
  return NextResponse.json(
    // (the owner's name is you: left out)
    postings.map((posting) => ({
      id: posting.id,
      title: posting.title,
      ...(posting.company !== undefined && { company: posting.company }),
      createdBy: posting.createdBy,
      createdAt: posting.createdAt,
      updatedAt: posting.updatedAt,
      applicationCount: posting.applicationCount,
      applicants: applicants.filter((application) => application.jobPostingId === posting.id),
    })),
  );
};
