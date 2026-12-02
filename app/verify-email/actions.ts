"use server";

import * as AccountEmailController from "@/lib/controllers/AccountEmailController";
import type { EmailLinkFormState } from "@/lib/views/auth/EmailLinkForm";

// Server Action "Send the link again" (a new verification link), used on /register/done, /login and
// /verify-email. Public. No data logic here: AccountEmailController (→ accountEmails.ts) decides, with
// the limit of 3 per email per 15 minutes. The email typed is given back so the field stays filled.
export async function resendVerificationAction(_state: EmailLinkFormState, formData: FormData): Promise<EmailLinkFormState> {
  const value = formData.get("email");
  const email = typeof value === "string" ? value : "";
  return { ...(await AccountEmailController.resendVerification(email)), email };
}
