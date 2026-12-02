"use server";

import { redirect } from "next/navigation";
import { clearLoginCookie, setLoginCookie } from "@/lib/auth/session";
import { CAPTCHA_FIELD, captchaMessage, requestIp } from "@/lib/captcha";
import { verify } from "@/lib/services/captchaService";
import { setFlash } from "@/lib/flash";
import * as AuthController from "@/lib/controllers/AuthController";
import type { LoginFormState } from "@/lib/views/auth/LoginForm";

// Server Actions for logging in (the form on /login) and logging out (the button in the header).
// No data logic here: they read the form, call AuthController, and set or delete the login cookie.
// A Server Action's redirect answers 303 when the form was sent without JavaScript.

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

// Log in. After a failed login the form gets back the email — never the password.
export async function loginAction(_previousState: LoginFormState, formData: FormData): Promise<LoginFormState> {
  const email = text(formData, "email");
  const next = text(formData, "next");

  // The bot check first (captcha service); a failed check keeps the email, never the password
  const captcha = await verify(formData.get(CAPTCHA_FIELD), await requestIp());
  if (!captcha.ok) return { error: captchaMessage(captcha.reason), email, next };

  const result = await AuthController.login(email, text(formData, "password"));
  if ("fields" in result) return { fields: result.fields, email, next };
  if ("error" in result) return { error: result.error, unverified: result.unverified, email, next };

  await setLoginCookie(result.token);
  redirect(AuthController.safeNextPath(next));
}

// Log out (a POST from the header's form button, never a link: a link could be followed by a
// prefetch or by another site). Deletes the cookie and goes home (a clean URL) with a ONE-TIME message
// "You are logged out." (a flash cookie, lib/flash.ts — shown once, gone after a refresh).
export async function logoutAction(): Promise<void> {
  await clearLoginCookie();
  await setFlash("logged-out");
  redirect("/");
}
