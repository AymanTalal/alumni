import { connection } from "next/server";
import * as AdminController from "@/lib/controllers/AdminController";
import * as ApplicationController from "@/lib/controllers/ApplicationController";
import { requireAdmin } from "@/lib/middleware/auth";
import AdminShell from "@/lib/views/admin/AdminShell";
import ApplicationListView from "@/lib/views/applications/ApplicationListView";
import { ClipboardIcon } from "@/lib/views/ui/icons";
import Panel from "@/lib/views/ui/Panel";
import { deleteApplicationAction, updateApplicationStatusAction } from "../actions";

// Route: "/admin/applications" — ADMIN ONLY (requireAdmin). Every application (applicant, job posting,
// status, date) in the shared table, with the status form and Remove.

export const metadata = { title: "Applications · Admin" };

export default async function AdminApplicationsPage() {
  await connection();
  await requireAdmin("/admin/applications");
  const { applications } = await AdminController.applications();

  return (
    <AdminShell title="Applications" description="Change where each application stands, or remove it.">
      <Panel
        title="All applications"
        icon={<ClipboardIcon />}
        iconTone="neutral"
        count={applications.length === 1 ? "1 application" : `${applications.length} applications`}
      >
        <ApplicationListView
          applications={applications}
          statuses={ApplicationController.STATUSES}
          updateStatusAction={updateApplicationStatusAction}
          deleteAction={deleteApplicationAction}
          canChangeStatus
          canWithdraw={() => true}
        />
      </Panel>
    </AdminShell>
  );
}
