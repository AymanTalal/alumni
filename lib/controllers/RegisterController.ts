// Register Controller for the page (view) side: the /register page and its Server Action.
// No Request / NextResponse here: it calls the User Model (registerUser, where every sign-up rule
// lives) and returns a plain result the form can show. The Model's messages are already written in
// the BRAND.md voice, so the page and the API show the same sentences.

import { canSignUp, type Viewer } from "@/lib/auth/permissions";
import * as UserModel from "@/lib/models/user";
import { sendVerificationEmail } from "./accountEmails";
import { clientMessageFor, PAGE_ERROR } from "./databaseErrors";
import { NOT_ALLOWED, toPageMessage } from "./pageMessages";

export type RegisterPageResult =
  | { userId: number; email: string; emailSent: boolean }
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

  if ("user" in result) {
    // The account is saved. Now the verification email — if it can't be sent (the mail server is
    // down, or anything else), the account STAYS saved and the next page offers "Send the link again".
    const user = { id: result.user.id, name: result.user.name, email: result.user.email as string };
    let emailSent = false;
    try {
      emailSent = (await sendVerificationEmail(user)).sent;
    } catch (error) {
      clientMessageFor(error); // logged on the server; the sign-up itself worked
    }
    return { userId: user.id, email: user.email, emailSent };
  }
  if (result.error === "validation") return { fields: result.fields };
  return { fields: { email: result.message } };
}

// The latest graduation year the form accepts (next year), for the field's hint and max
export const maxGraduationYear = (): number => UserModel.graduationYearMax();
