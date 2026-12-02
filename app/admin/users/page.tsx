import { connection } from "next/server";
import * as AdminController from "@/lib/controllers/AdminController";
import { requireAdmin } from "@/lib/middleware/auth";
import AdminShell from "@/lib/views/admin/AdminShell";
import AdminUsersView from "@/lib/views/admin/AdminUsersView";
import { UsersIcon } from "@/lib/views/ui/icons";
import Panel from "@/lib/views/ui/Panel";
import { changeRoleAction, deleteUserAction, removeUserPhotoAction } from "../actions";

// Route: "/admin/users" (?q= searches by name or email) — ADMIN ONLY (requireAdmin). The users table:
// change a role, Edit (the profile form /users/{id}/edit), Remove photo, Delete. The rules — never your own admin
// role, never yourself, never the last admin — are checked on the server by the Server Actions
// (../actions.ts) through UserController and lib/auth/permissions.ts.

export const metadata = { title: "Users · Admin" };

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  await connection();
  const { q } = await searchParams;
  const search = typeof q === "string" ? q.slice(0, 100) : "";
  const viewer = await requireAdmin(search ? `/admin/users?q=${encodeURIComponent(search)}` : "/admin/users");
  const users = await AdminController.users(search);

  return (
    <AdminShell title="Users" description="Change roles, edit and delete accounts.">
      <Panel title={search ? "Search results" : "All users"} icon={<UsersIcon />} count={users.length === 1 ? "1 person" : `${users.length} people`}>
        <AdminUsersView
          users={users}
          search={search}
          viewerId={viewer.id}
          changeRoleAction={changeRoleAction}
          deleteAction={deleteUserAction}
          removePhotoAction={removeUserPhotoAction}
        />
      </Panel>
    </AdminShell>
  );
}
