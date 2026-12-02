"use client";

import { useActionState } from "react";
import type { RegisterFieldErrors } from "@/lib/models/user";
import { Button, ButtonLink } from "../ui/Button";
import CaptchaBox from "../ui/CaptchaBox";
import { Field, FormMessage, Input } from "../ui/Field";

// View: the sign-up form on /register (DESIGN.md §5). Markup and styling only, no data logic:
// submitting it runs the Server Action passed in as `action` (registerAction), and the form shows
// each error directly under its own field. After an error every field keeps what was typed EXCEPT
// the two passwords, which come back empty (they are never sent back to the browser).
// A Client Component only because React's useActionState runs in the browser.

export type RegisterFormState = {
  fields?: RegisterFieldErrors; // one message per broken field
  error?: string; // saving failed for a reason the person can't fix
  values?: { name?: string; email?: string; graduationYear?: string; department?: string; city?: string };
};

type Props = {
  action: (state: RegisterFormState, formData: FormData) => Promise<RegisterFormState>;
  maxYear: number;
};

export default function RegisterForm({ action, maxYear }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const errors = state.fields ?? {};
  const errorCount = Object.keys(errors).length;

  return (
    // noValidate: the server checks every rule and shows each message next to its field, in our
    // own words (the browser's checks would stop at the first field, in its own words)
    <form action={formAction} noValidate className="flex flex-col gap-5">
      {errorCount > 1 && (
        <FormMessage tone="error">Please fix the {errorCount} fields marked below.</FormMessage>
      )}
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}

      <Field label="Name" required error={errors.name}>
        <Input name="name" defaultValue={state.values?.name} autoComplete="name" maxLength={100} />
      </Field>
      <Field label="Email" required error={errors.email}>
        <Input name="email" type="email" defaultValue={state.values?.email} autoComplete="email" />
      </Field>
      <Field
        label="Password"
        required
        // the hint and the error say the same thing, so the hint steps aside while the error shows
        hint={errors.password ? undefined : "At least 8 characters, with at least one letter and one number."}
        error={errors.password}
      >
        <Input name="password" type="password" autoComplete="new-password" />
      </Field>
      <Field label="Confirm password" required error={errors.confirmPassword}>
        <Input name="confirmPassword" type="password" autoComplete="new-password" />
      </Field>
      <Field label="Graduation year" hint={`Optional. From 1950 to ${maxYear}.`} error={errors.graduationYear}>
        <Input
          name="graduationYear"
          type="number"
          inputMode="numeric"
          min={1950}
          max={maxYear}
          step={1}
          defaultValue={state.values?.graduationYear}
        />
      </Field>
      <Field label="Department" hint="Optional." error={errors.department}>
        <Input name="department" defaultValue={state.values?.department} autoComplete="organization-title" />
      </Field>
      <Field label="City" hint="Optional." error={errors.city}>
        <Input name="city" defaultValue={state.values?.city} autoComplete="address-level2" />
      </Field>

      <CaptchaBox resetSignal={state} />

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Creating account…" : "Create account"}
        </Button>
        <ButtonLink href="/" variant="secondary">
          Cancel
        </ButtonLink>
      </div>
    </form>
  );
}
