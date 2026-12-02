"use client";

import { useActionState } from "react";
import { Button } from "../ui/Button";
import { Field, FormMessage, Input } from "../ui/Field";
import TextLink from "../ui/TextLink";

// View: "Choose a new password" on /reset-password — the new password twice (the sign-up rules), each
// error under its field; the password fields never come back filled in. The link's token rides along
// in a hidden field (it is already in the address; the server checks it again). If the link stopped
// working meanwhile, the message says so with a link to ask for a new one. On success the Server
// Action goes to /login with "Your password was changed. You can log in now." Markup only.

export type ResetPasswordFormState = { fields?: Record<string, string>; error?: string; problem?: string };

type Props = {
  token: string;
  action: (state: ResetPasswordFormState, formData: FormData) => Promise<ResetPasswordFormState>;
};

export default function ResetPasswordForm({ token, action }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const errors = state.fields ?? {};
  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      {state.problem && (
        <FormMessage tone="error">
          {state.problem} <TextLink href="/forgot-password">Ask for a new link</TextLink>
        </FormMessage>
      )}
      <input type="hidden" name="token" value={token} />
      <Field
        label="New password"
        required
        hint={errors.password ? undefined : "At least 8 characters, with at least one letter and one number."}
        error={errors.password}
      >
        <Input name="password" type="password" autoComplete="new-password" />
      </Field>
      <Field label="Confirm new password" required error={errors.confirmPassword}>
        <Input name="confirmPassword" type="password" autoComplete="new-password" />
      </Field>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Change password"}
        </Button>
      </div>
    </form>
  );
}
