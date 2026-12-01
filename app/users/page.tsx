import { connection } from "next/server";
import { canAddUser } from "@/lib/auth/permissions";
import * as UserController from "@/lib/controllers/UserController";
import { requireLogin } from "@/lib/middleware/auth";
import { ButtonLink } from "@/lib/views/ui/Button";
import PageBand from "@/lib/views/ui/PageBand";
import PageContainer from "@/lib/views/ui/PageContainer";
import UserListView from "@/lib/views/users/UserListView";

// Route: "/users"  (file: app/users/page.tsx)
// GET /users → Page → UserController.getAll → Model, rendered by UserListView (a grid of person
// cards, DESIGN.md §9). New users are added on /users/new; Edit and Delete are on each person's page.
// One primary button per view: "Add a graduate" in the band — or, when the list is empty, the empty
// state's button and nothing in the band.

export const metadata = { title: "Graduates & students" };

export default async function UsersPage() {
  // Render on every request, so newly created users show up
  // (otherwise Next.js could render this page once at build time, when the list is empty)
  await connection();

  // See users: logged in only — a guest goes to /login?next=/users and comes back after logging in
  const viewer = await requireLogin("/users");
  const canAdd = canAddUser(viewer); // "Add a graduate": an admin only
  const { users } = await UserController.getAll();

  return (
    <PageContainer
      band={
        <PageBand
          eyebrow="Directory"
          title="Graduates & students"
          description={canAdd ? "Find a graduate, or add one to the directory." : "Find a graduate."}
          count={users.length === 1 ? "1 person" : `${users.length} people`}
          actions={
            users.length > 0 && canAdd ? (
              <ButtonLink href="/users/new" variant="onAction">
                Add a graduate
              </ButtonLink>
            ) : undefined
          }
        />
      }
    >
      <UserListView users={users} canAdd={canAdd} />
    </PageContainer>
  );
}
