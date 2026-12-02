"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { CAPTCHA_FIELD, captchaMessage, requestIp } from "@/lib/captcha";
import * as RegisterController from "@/lib/controllers/RegisterController";
import { currentViewer } from "@/lib/middleware/auth";
import { setRegisterNotice } from "@/lib/registerNotice";
import { verify } from "@/lib/services/captchaService";
import type { RegisterFormState } from "@/lib/views/register/RegisterForm";

// Server Action for the sign-up form on /register. No data logic here: it reads the form, calls
// RegisterController (→ the User Model, where the rules live) and returns the errors or redirects.
// The passwords are passed on once and never returned: after an error, the form gets back every
// value EXCEPT the two passwords, so they come back empty.

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function registerAction(
  _previousState: RegisterFormState,
  formData: FormData,
): Promise<RegisterFormState> {
  // Only these fields are read: a "role" or "id" added to the form is never passed on
  const values = {
    name: text(formData, "name"),
    email: text(formData, "email"),
    graduationYear: text(formData, "graduationYear"),
    department: text(formData, "department"),
    city: text(formData, "city"),
  };

  // The bot check first (Cloudflare Turnstile, through the captcha service): "the browser shows the
  // box, the server decides". A failed check keeps the typed fields — never the passwords.
  const captcha = await verify(formData.get(CAPTCHA_FIELD), await requestIp());
  if (!captcha.ok) return { error: captchaMessage(captcha.reason), values };

  // Sign up is for guests (and admins): the controller checks who is logged in, if anyone
  const result = await RegisterController.register(await currentViewer(), {
    ...values,
    password: text(formData, "password"),
    confirmPassword: text(formData, "confirmPassword"),
  });

  if ("fields" in result) return { fields: result.fields, values };
  if ("error" in result) return { error: result.error, values };

  // Success: the new person shows up in the directory and on the homepage. Then go to the
  // confirmation page, which says whether the verification email went out (a short-lived cookie,
  // lib/registerNotice.ts). A Server Action's redirect answers 303 when the form was sent without
  // JavaScript, so the browser follows it with a GET.
  await setRegisterNotice({ email: result.email, sent: result.emailSent });
  revalidatePath("/users");
  revalidatePath("/");
  redirect("/register/done");
}
