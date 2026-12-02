"use server";

import { CAPTCHA_FIELD, captchaMessage, requestIp } from "@/lib/captcha";
import * as AccountEmailController from "@/lib/controllers/AccountEmailController";
import { verify } from "@/lib/services/captchaService";
import type { EmailLinkFormState } from "@/lib/views/auth/EmailLinkForm";

// Server Action of /forgot-password: always the same answer for any email ("If an account exists for
// this email, we sent a link."), except a wrong email field or the limit (3 per email per 15 minutes).
export async function forgotPasswordAction(_state: EmailLinkFormState, formData: FormData): Promise<EmailLinkFormState> {
  const value = formData.get("email");
  const email = typeof value === "string" ? value : "";
  // The bot check first (captcha service); the email stays in the field
  const captcha = await verify(formData.get(CAPTCHA_FIELD), await requestIp());
  if (!captcha.ok) return { error: captchaMessage(captcha.reason), email };
  return { ...(await AccountEmailController.forgotPassword(email)), email };
}
