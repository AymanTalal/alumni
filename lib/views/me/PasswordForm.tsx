"use client";

import { useActionState } from "react";
import { Button } from "../ui/Button";
import { Field, FormMessage, Input } from "../ui/Field";

// View: "Change password" on /me — the current password, the new one and the new one again (the
// sign-up rules). Each error under its field; the password fields never come back filled in. Its
// button is the page's ONE primary button. A Client Component only for useActionState.

type State = { fields?: Record<string, string>; error?: string; message?: string };
type Props = { action: (state: State, formData: FormData) => Promise<State> };

export default function PasswordForm({ action }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const errors = state.fields ?? {};
  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      {state.message && <FormMessage tone="success">{state.message}</FormMessage>}
      <Field label="Current password" required error={errors.currentPassword}>
        <Input name="currentPassword" type="password" autoComplete="current-password" />
      </Field>
      <Field
        label="New password"
        required
        hint={errors.newPassword ? undefined : "At least 8 characters, with at least one letter and one number."}
        error={errors.newPassword}
      >
        <Input name="newPassword" type="password" autoComplete="new-password" />
      </Field>
      <Field label="Confirm new password" required error={errors.confirmPassword}>
        <Input name="confirmPassword" type="password" autoComplete="new-password" />
      </Field>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Changing…" : "Change password"}
        </Button>
      </div>
    </form>
  );
}
