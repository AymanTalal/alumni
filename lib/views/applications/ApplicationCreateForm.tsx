"use client";

import { useActionState } from "react";
import { Button } from "../ui/Button";
import { FormMessage } from "../ui/Field";

// View: the "Apply" form on a job posting's page, for a logged-in graduate (lib/auth/permissions.ts:
// apply — self). It has NO user field: the applicant is always the logged-in user, decided on the
// server (a userId sent anyway would be ignored). Its button is the page's ONE primary button
// (DESIGN.md). Markup and styling only, no data logic: submitting it runs the Server Action passed in
// as `action` (bound to this posting's id), and the form shows the result it returns.
// A Client Component only because React's useActionState runs in the browser.

export type ApplicationFormState = {
  error?: string; // e.g. "You have already applied to this job posting."
  message?: string; // success message
};

type Props = {
  jobPostingId: number;
  action: (jobPostingId: number, state: ApplicationFormState) => Promise<ApplicationFormState>;
};

export default function ApplicationCreateForm({ jobPostingId, action }: Props) {
  const [state, formAction, pending] = useActionState(action.bind(null, jobPostingId), {});

  return (
    <form action={formAction} className="flex flex-col gap-4 text-left">
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Applying…" : "Apply for this job"}
        </Button>
      </div>
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      {state.message && <FormMessage tone="success">{state.message}</FormMessage>}
    </form>
  );
}
