import { connection } from "next/server";
import * as MeController from "@/lib/controllers/MeController";
import { requireLogin } from "@/lib/middleware/auth";
import MeShell from "@/lib/views/me/MeShell";
import MyApplicationsView from "@/lib/views/me/MyApplicationsView";
import { ClipboardIcon } from "@/lib/views/ui/icons";
import Panel from "@/lib/views/ui/Panel";
import { withdrawApplicationAction } from "../actions";

// Route: "/me/applications" — MY applications (status, date, a link to the posting, Withdraw).
// Logged in only (a guest → /login?next=/me/applications); always the logged-in user's own.

export const metadata = { title: "My applications" };

export default async function MyApplicationsPage() {
  await connection();
  const viewer = await requireLogin("/me/applications");
  const applications = await MeController.applications(viewer);

  return (
    <MeShell title="My applications" description="The job postings you applied to, and where each one stands.">
      <Panel
        title="Your applications"
        icon={<ClipboardIcon />}
        iconTone="neutral"
        count={applications.length === 1 ? "1 application" : `${applications.length} applications`}
      >
        <MyApplicationsView applications={applications} withdrawAction={withdrawApplicationAction} />
      </Panel>
    </MeShell>
  );
}
