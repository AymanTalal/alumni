"use client";

import { useActionState } from "react";
import { Button } from "../ui/Button";
import { Field, FormMessage, Input } from "../ui/Field";

// View: "Send a test email" on /admin/mail — the recipient (pre-filled with the admin's own email)
// and the page's ONE primary button. A wrong address shows its error under the field (what was typed
// is kept); the limit message shows above the form. A sent / failed result comes back as a one-time
// flash message under the header. A Client Component only for useActionState.

type State = { fields?: { to: string }; error?: string; to?: string };
type Props = { defaultTo: string; action: (state: State, formData: FormData) => Promise<State> };

export default function MailTestForm({ defaultTo, action }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      <Field
        label="Recipient"
        required
        hint={state.fields?.to ? undefined : "At most 5 test emails per admin in 10 minutes."}
        error={state.fields?.to}
      >
        <Input
          key={state.to ?? defaultTo}
          name="to"
          type="email"
          autoComplete="email"
          defaultValue={state.to ?? defaultTo}
        />
      </Field>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send test email"}
        </Button>
      </div>
    </form>
  );
}
