import { connection } from "next/server";
import { notFound } from "next/navigation";
import * as MeController from "@/lib/controllers/MeController";
import { requireLogin } from "@/lib/middleware/auth";
import MeShell from "@/lib/views/me/MeShell";
import PasswordForm from "@/lib/views/me/PasswordForm";
import ProfileView from "@/lib/views/me/ProfileView";
import Panel from "@/lib/views/ui/Panel";
import { UserIcon } from "@/lib/views/ui/icons";
import { changePasswordAction } from "./actions";

// Route: "/me" (file: app/me/page.tsx) — My profile, in the personal area. Logged in only: a guest goes
// to /login?next=/me. The data is ALWAYS the logged-in user's (the login cookie) — the address holds no
// id, so nobody can open someone else's personal page. Edit → /me/edit; Change password → the Server
// Action in ./actions.ts (the current password must be right).

export const metadata = { title: "My profile" };

export default async function MyProfilePage() {
  await connection();
  const viewer = await requireLogin("/me");
  const user = await MeController.profile(viewer);
  if (!user) notFound(); // the account was deleted a moment ago

  return (
    <MeShell title="My profile" description="Your details, and your password.">
      <ProfileView user={user} role={viewer.role} />
      <Panel title="Change password" icon={<UserIcon />} description="Type your current password, then the new one twice.">
        <div className="max-w-md">
          <PasswordForm action={changePasswordAction} />
        </div>
      </Panel>
    </MeShell>
  );
}
