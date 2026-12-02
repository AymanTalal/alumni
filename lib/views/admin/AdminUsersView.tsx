import type { AdminUser } from "@/lib/models/user";
import { formatShortDate } from "../announcements/formatDate";
import Avatar from "../ui/Avatar";
import { Badge } from "../ui/Badge";
import { Button, ButtonLink } from "../ui/Button";
import EmptyState from "../ui/EmptyState";
import { Input } from "../ui/Field";
import { RowActions, Table, TableBody, TableHead, Td, Th, Tr } from "../ui/Table";
import TextLink from "../ui/TextLink";
import DeleteUserButton, { type DeleteUserState } from "../users/DeleteUserButton";
import RemovePhotoButton from "./RemovePhotoButton";
import RoleForm from "./RoleForm";

// View: the admin panel's users table (/admin/users): a search by name or email (a plain GET form,
// so the search is in the address: /admin/users?q=…), then one row per person — name and email, the
// role (the RoleForm), when they joined, and Edit / Remove photo (only with a photo) / Delete. Your own row is marked "You": trying to
// remove your own admin role or delete yourself is refused by the server with a clear message (the
// button is not the rule — the Server Action and lib/auth/permissions.ts are).
// Markup only: the page passes the users and the Server Actions.

type State = { error?: string; message?: string };
type Props = {
  users: AdminUser[];
  search: string;
  viewerId: number;
  changeRoleAction: (userId: number, state: State, formData: FormData) => Promise<State>;
  deleteAction: (userId: number, state: DeleteUserState, formData: FormData) => Promise<DeleteUserState>;
  removePhotoAction: (userId: number) => Promise<State>;
};

export default function AdminUsersView({ users, search, viewerId, changeRoleAction, deleteAction, removePhotoAction }: Props) {
  return (
    <div className="flex flex-col gap-5">
      <form method="get" action="/admin/users" role="search" className="flex flex-wrap items-center gap-2">
        <Input name="q" type="search" defaultValue={search} placeholder="Search by name or email" aria-label="Search by name or email" className="max-w-sm" />
        <Button type="submit" variant="secondary">
          Search
        </Button>
        {search && (
          <TextLink href="/admin/users" className="text-sm">
            Clear
          </TextLink>
        )}
      </form>

      {users.length === 0 ? (
        <EmptyState title={search ? `No one matches “${search}”.` : "No users yet."}>
          {search ? "Check the spelling, or search for part of the name or email." : "People appear here when they sign up."}
        </EmptyState>
      ) : (
        <Table>
          <TableHead>
            <Th>Person</Th>
            <Th>Role</Th>
            <Th>Joined</Th>
            <Th align="right">Actions</Th>
          </TableHead>
          <TableBody>
            {users.map((user) => {
              const isYou = user.id === viewerId;
              return (
                <Tr key={user.id}>
                  <Td className="min-w-56">
                    <div className="flex items-center gap-3">
                      <Avatar name={user.name} size="sm" photoUrl={user.photoUrl} />
                      <div className="min-w-0">
                        <TextLink href={`/users/${user.id}`}>{user.name}</TextLink>
                        {isYou && <span className="ml-2"><Badge tone="primary">You</Badge></span>}
                        <div className="text-muted">{user.email ?? "Email: Not given"}</div>
                      </div>
                    </div>
                  </Td>
                  <Td className="[&_select]:min-w-32">
                    <RoleForm key={user.role} userId={user.id} userName={user.name} role={user.role} action={changeRoleAction} />
                  </Td>
                  <Td className="whitespace-nowrap text-muted">{formatShortDate(user.createdAt)}</Td>
                  <Td align="right">
                    <RowActions>
                      <ButtonLink href={`/users/${user.id}/edit`} variant="secondary" size="sm">
                        Edit
                      </ButtonLink>
                      {user.photoUrl && <RemovePhotoButton userId={user.id} userName={user.name} action={removePhotoAction} />}
                      <DeleteUserButton userId={user.id} userName={user.name} action={deleteAction} />
                    </RowActions>
                  </Td>
                </Tr>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
