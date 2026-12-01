"use client";

import { useActionState } from "react";
import { Button } from "../ui/Button";
import { Select } from "../ui/Field";

// View: the role dropdown in a row of the admin users table (Graduate / Admin) and a Save button
// (secondary — a table row never holds a primary button). Shows the result next to it, e.g. "You
// can't remove your own admin role." Markup only: the Server Action (bound to the user's id) and the
// rules on the server decide. A Client Component only because useActionState runs in the browser.

type State = { error?: string; message?: string };
type Props = {
  userId: number;
  userName: string;
  role: "graduate" | "admin";
  action: (userId: number, state: State, formData: FormData) => Promise<State>;
};

export default function RoleForm({ userId, userName, role, action }: Props) {
  const [state, formAction, pending] = useActionState(action.bind(null, userId), {});
  return (
    <form action={formAction} className="flex flex-col items-start gap-1">
      <div className="flex items-center gap-2">
        <Select name="role" defaultValue={role} aria-label={`Role of ${userName}`} compact className="min-w-32">
          <option value="graduate">Graduate</option>
          <option value="admin">Admin</option>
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
