"use server";

import { redirect } from "next/navigation";
import * as AccountEmailController from "@/lib/controllers/AccountEmailController";
import { setFlash } from "@/lib/flash";
import type { ResetPasswordFormState } from "@/lib/views/auth/ResetPasswordForm";

// Server Action of /reset-password: the new password (sign-up rules) with the link's token. On
// success: the password is changed, the link used, the other reset links cancelled, the email marked
// verified — then /login with the one-time message "Your password was changed. You can log in now."
// The passwords and the token are never given back to the form.
function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function resetPasswordAction(_state: ResetPasswordFormState, formData: FormData): Promise<ResetPasswordFormState> {
  const result = await AccountEmailController.resetPassword(
    text(formData, "token"),
    text(formData, "password"),
    text(formData, "confirmPassword"),
  );
  if ("fields" in result) return { fields: result.fields };
  if ("problem" in result) return { problem: result.problem };
  if ("error" in result) return { error: result.error };
  await setFlash("password-changed");
  redirect("/login");
}
