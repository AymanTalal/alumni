"use client";

import { useActionState } from "react";
import { Button } from "../ui/Button";
import CaptchaBox from "../ui/CaptchaBox";
import { Field, FormMessage, Input } from "../ui/Field";
import TextLink from "../ui/TextLink";
import EmailLinkForm, { type EmailLinkFormState } from "./EmailLinkForm";

// View: the login form on /login (DESIGN.md §5). Markup and styling only, no data logic: submitting
// it runs the Server Action passed in as `action` (loginAction). A failed login shows ONE message
// ("The email or password is not correct.") and keeps the email; the password always comes back
// empty (it is never sent back to the browser). `next` (where to go afterwards) rides along in a
// hidden field; the server checks that it is a safe path before using it.
// An account whose email isn't verified yet (told only after the right password) gets "Please verify
// your email first." and, under the form, "Send the link again" (its own form, the email filled in).
// "Forgot your password?" links to /forgot-password.
// A Client Component only because React's useActionState runs in the browser.

export type LoginFormState = {
  fields?: { email?: string; password?: string }; // an empty field
  error?: string; // the login failed (or saving failed)
  unverified?: boolean; // the password was right, but the email isn't verified yet
  email?: string; // refills the email after an error
  next?: string;
};

type Props = {
  action: (
    state: LoginFormState,
    formData: FormData,
  ) => Promise<LoginFormState>;
  next?: string;
  resendAction: (
    state: EmailLinkFormState,
    formData: FormData,
  ) => Promise<EmailLinkFormState>;
};

export default function LoginForm({ action, next, resendAction }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const errors = state.fields ?? {};

  return (
    <div className="flex flex-col gap-6">
      {/* noValidate: the server checks the fields and answers in our own words */}
      <form action={formAction} noValidate className="flex flex-col gap-5">
        {state.error && <FormMessage tone="error">{state.error}</FormMessage>}

        <input type="hidden" name="next" value={state.next ?? next ?? ""} />
        <Field label="Email" required error={errors.email}>
          <Input
            name="email"
            type="email"
            defaultValue={state.email}
            autoComplete="email"
          />
        </Field>
        <Field
          label="Password"
          required
          hint={
            <TextLink href="/forgot-password">Forgot your password?</TextLink>
          }
          error={errors.password}
        >
          <Input
            name="password"
            type="password"
            autoComplete="current-password"
          />
        </Field>

        <CaptchaBox resetSignal={state} />

        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <Button type="submit" disabled={pending}>
            {pending ? "Logging in…" : "Log in"}
          </Button>
          <p className="text-sm text-muted">
            No account yet?{" "}
            <TextLink href="/register">Create an account</TextLink>
          </p>
        </div>
      </form>
      {state.unverified && (
        <div className="border-t border-border pt-5">
          <p className="mb-4 text-sm text-muted">
            Didn&apos;t get the link, or did it expire? We can send a new one.
          </p>
          <EmailLinkForm
            action={resendAction}
            buttonLabel="Send the link again"
            defaultEmail={state.email}
            primary={false}
          />
        </div>
      )}
    </div>
  );
}
