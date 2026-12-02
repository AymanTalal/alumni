"use client";

import { useActionState } from "react";
import { Button } from "../ui/Button";

// View: "Remove photo" in a row of the admin users table — asks for confirmation, then runs the
// Server Action (admins only, checked on the server) and shows its error if there is one. Shown only
// for a user who has a photo. A Client Component for the confirmation dialog and useActionState.

type State = { error?: string; message?: string };
type Props = {
  userId: number;
  userName: string;
  action: (userId: number) => Promise<State>;
};

export default function RemovePhotoButton({ userId, userName, action }: Props) {
  const [state, formAction, pending] = useActionState(() => action(userId), {});
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(`Remove the photo of "${userName}"? Their initials will show instead.`)) event.preventDefault();
      }}
      className="inline-flex flex-col"
    >
      <Button type="submit" variant="danger" size="sm" disabled={pending}>
        {pending ? "Removing…" : "Remove photo"}
      </Button>
      {state.error && <span className="mt-1 text-sm text-danger">{state.error}</span>}
    </form>
  );
}
