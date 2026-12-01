// Register Controller for the page (view) side: the /register page and its Server Action.
// No Request / NextResponse here: it calls the User Model (registerUser, where every sign-up rule
// lives) and returns a plain result the form can show. The Model's messages are already written in
// the BRAND.md voice, so the page and the API show the same sentences.

import { canSignUp, type Viewer } from "@/lib/auth/permissions";
import * as UserModel from "@/lib/models/user";
import { clientMessageFor, PAGE_ERROR } from "./databaseErrors";
import { NOT_ALLOWED, toPageMessage } from "./pageMessages";

export type RegisterPageResult =
  | { userId: number }
  | { fields: UserModel.RegisterFieldErrors }
  | { error: string };

// Signs a person up. A taken email is shown next to the email field, like the other field errors.
// An unexpected database error becomes the friendly page message (and is logged on the server).
// Sign up: guests and admins (a logged-in graduate may not — lib/auth/permissions.ts).
export async function register(viewer: Viewer, input: UserModel.RegisterInput): Promise<RegisterPageResult> {
  if (!canSignUp(viewer)) return { error: toPageMessage(NOT_ALLOWED) };
  let result: UserModel.RegisterResult;
  try {
    result = await UserModel.registerUser(input);
  } catch (error) {
    clientMessageFor(error);
    return { error: PAGE_ERROR };
  }

  if ("user" in result) return { userId: result.user.id };
  if (result.error === "validation") return { fields: result.fields };
  return { fields: { email: result.message } };
}

// The latest graduation year the form accepts (next year), for the field's hint and max
export const maxGraduationYear = (): number => UserModel.graduationYearMax();
