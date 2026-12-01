"use client";

import { useActionState } from "react";
import { Button } from "../ui/Button";
import { Select } from "../ui/Field";

// View: the owner dropdown in a row of the admin job postings table — every person, or "No owner" —
// and a Save button (secondary). Markup only: the Server Action (bound to the posting's id) and the
// rules on the server decide. A Client Component only because useActionState runs in the browser.

type State = { error?: string; message?: string };
type Props = {
  jobPostingId: number;
  title: string;
  ownerId?: number;
  people: { id: number; name: string; email?: string }[];
  action: (jobPostingId: number, state: State, formData: FormData) => Promise<State>;
};

export default function OwnerForm({ jobPostingId, title, ownerId, people, action }: Props) {
  const [state, formAction, pending] = useActionState(action.bind(null, jobPostingId), {});
  return (
    <form action={formAction} className="flex flex-col items-start gap-1">
      <div className="flex items-center gap-2">
        <Select name="ownerId" defaultValue={ownerId === undefined ? "" : String(ownerId)} aria-label={`Owner of ${title}`} compact className="min-w-44">
          <option value="">No owner</option>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
              {person.email ? ` (${person.email})` : ""}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="secondary" size="sm" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
      {state.error && <span className="max-w-64 text-sm text-danger">{state.error}</span>}
      {state.message && <span className="text-sm text-primary-hover">{state.message}</span>}
    </form>
  );
}
