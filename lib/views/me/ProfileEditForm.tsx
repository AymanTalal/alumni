"use client";

import { useActionState } from "react";
import { Button, ButtonLink } from "../ui/Button";
import { Field, FormMessage, Input } from "../ui/Field";

// View: the "Edit my profile" form on /me/edit — name, department, city, graduation year. The email is
// shown but can't be changed here (it is how you log in), and the role is an admin's decision.
// Each error under its field; after an error the form keeps what was typed. The form sends NO user
// id: the Server Action uses the logged-in account. A Client Component only for useActionState.

type State = { fields?: Record<string, string>; error?: string; values?: Record<string, string> };
type Props = {
  initial: { name: string; email?: string; department?: string; city?: string; graduationYear?: number };
  maxYear: number;
  action: (state: State, formData: FormData) => Promise<State>;
};

export default function ProfileEditForm({ initial, maxYear, action }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const errors = state.fields ?? {};
  const value = (key: "name" | "department" | "city" | "graduationYear") =>
    state.values ? state.values[key] : (initial[key]?.toString() ?? "");

  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      <Field label="Name" required error={errors.name}>
        <Input name="name" defaultValue={value("name")} autoComplete="name" maxLength={100} />
      </Field>
      <Field label="Email" hint="Your email is how you log in, so it can't be changed here.">
        <Input value={initial.email ?? "Not given"} readOnly disabled />
      </Field>
      <Field label="Department" hint="Optional." error={errors.department}>
        <Input name="department" defaultValue={value("department")} />
      </Field>
      <Field label="City" hint="Optional." error={errors.city}>
        <Input name="city" defaultValue={value("city")} autoComplete="address-level2" />
      </Field>
      <Field label="Graduation year" hint={`Optional. From 1950 to ${maxYear}.`} error={errors.graduationYear}>
        <Input name="graduationYear" type="number" inputMode="numeric" min={1950} max={maxYear} step={1} defaultValue={value("graduationYear")} />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
        <ButtonLink href="/me" variant="secondary">
          Cancel
        </ButtonLink>
      </div>
    </form>
  );
}
