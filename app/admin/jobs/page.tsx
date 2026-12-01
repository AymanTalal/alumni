import { connection } from "next/server";
import * as AdminController from "@/lib/controllers/AdminController";
import { requireAdmin } from "@/lib/middleware/auth";
import AdminJobPostingsView from "@/lib/views/admin/AdminJobPostingsView";
import AdminShell from "@/lib/views/admin/AdminShell";
import { BriefcaseIcon } from "@/lib/views/ui/icons";
import Panel from "@/lib/views/ui/Panel";
import { deleteJobPostingAction, setOwnerAction } from "../actions";

// Route: "/admin/jobs" — ADMIN ONLY (requireAdmin). The job postings table: the owner (or "No owner")
// with a form to set or change it, the applications count, Edit (/jobs/{id}/edit) and Delete.

export const metadata = { title: "Job postings · Admin" };

export default async function AdminJobsPage() {
  await connection();
  await requireAdmin("/admin/jobs");
  const { jobPostings, people } = await AdminController.jobPostings();

  return (
    <AdminShell title="Job postings" description="Edit and delete postings, and set who owns them.">
      <Panel
        title="All job postings"
        icon={<BriefcaseIcon />}
        iconTone="accent"
        count={jobPostings.length === 1 ? "1 job posting" : `${jobPostings.length} job postings`}
      >
        <AdminJobPostingsView jobPostings={jobPostings} people={people} setOwnerAction={setOwnerAction} deleteAction={deleteJobPostingAction} />
      </Panel>
    </AdminShell>
  );
}
