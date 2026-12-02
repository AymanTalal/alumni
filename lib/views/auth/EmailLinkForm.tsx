"use client";

import { useActionState } from "react";
import { Button } from "../ui/Button";
import CaptchaBox from "../ui/CaptchaBox";
import { Field, FormMessage, Input } from "../ui/Field";

// View: a one-field form that asks for an email link — "Send the link again" (verification, on
// /register/done, /login and /verify-email) and "Send me a link" (/forgot-password). The email can be
// pre-filled; a wrong email shows its error under the field; the answer (sent, the same answer for
// any email, "try again in N minutes", or "we couldn't send the link") shows above the field.
// `primary`: the page's one primary button, otherwise a secondary one. `captcha`: show the Turnstile
// box (/forgot-password). Markup only; a Client
// Component only for useActionState.

export type EmailLinkFormState = { field?: string; error?: string; message?: string; email?: string };

type Props = {
  action: (state: EmailLinkFormState, formData: FormData) => Promise<EmailLinkFormState>;
  buttonLabel: string;
  defaultEmail?: string;
  primary?: boolean;
  captcha?: boolean;
};

export default function EmailLinkForm({ action, buttonLabel, defaultEmail = "", primary = true, captcha = false }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const email = state.email ?? defaultEmail;
  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      {state.message && <FormMessage tone="success">{state.message}</FormMessage>}
      <Field label="Email" required error={state.field}>
        <Input key={email} name="email" type="email" autoComplete="email" defaultValue={email} />
      </Field>
      {captcha && <CaptchaBox resetSignal={state} />}
      <div>
        <Button type="submit" variant={primary ? "primary" : "secondary"} disabled={pending}>
          {pending ? "Sending…" : buttonLabel}
        </Button>
      </div>
    </form>
  );
}
