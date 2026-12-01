import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { canApply, canApplyTo, canEditJobPosting, canSeeApplicants, canWithdrawApplication } from "@/lib/auth/permissions";
import * as ApplicationController from "@/lib/controllers/ApplicationController";
import * as JobPostingController from "@/lib/controllers/JobPostingController";
import { currentViewer } from "@/lib/middleware/auth";
import JobApplicationsView from "@/lib/views/applications/JobApplicationsView";
import JobApplyPanel from "@/lib/views/applications/JobApplyPanel";
import JobPostingDetailView from "@/lib/views/jobs/JobPostingDetailView";
import PageBand from "@/lib/views/ui/PageBand";
import PageContainer from "@/lib/views/ui/PageContainer";
import {
  createApplicationAction,
  deleteApplicationAction,
  deleteJobPostingAction,
  updateApplicationStatusAction,
} from "../actions";

// Route: "/jobs/:id"  (file: app/jobs/[id]/page.tsx)
// GET → Page → JobPostingController.getById → Model, rendered by JobPostingDetailView, and the
//       Applications section: for an ADMIN the Applicants panel (ApplicationController.getAllForJob,
//       JobApplicationsView); for a graduate the Apply panel (JobApplyPanel: Apply, or their own
//       application and Withdraw); for a guest "Log in to apply". Edit / Delete only for the owner or
//       an admin (lib/auth/permissions.ts) — the Server Actions check the same rules again.
// The buttons run Server Actions in ../actions.ts: Delete → JobPostingController.delete;
// Apply → ApplicationController.createForJob; Update → ApplicationController.updateStatus;
// Remove / Withdraw → ApplicationController.delete.
// The page band, the posting header card over it, then the Applicants or Apply panel (DESIGN.md §9);
// the ONE primary button is "Apply for this job" (or "Log in to apply").

// The browser tab shows the posting's title ("Data Engineer · IU Alumni")
export async function generateMetadata({ params }: PageProps<"/jobs/[id]">): Promise<Metadata> {
  const result = await JobPostingController.getById((await params).id);
  return "error" in result ? {} : { title: result.jobPosting.title };
}

export default async function JobPostingPage({ params }: PageProps<"/jobs/[id]">) {
  // Render on every request, so the page always reflects the current data
  await connection();

  const { id } = await params;
  const result = await JobPostingController.getById(id);

  // Unknown or invalid id → 404 status and the "Job posting not found" page in ./not-found.tsx
  if ("error" in result) notFound();

  const applications = await ApplicationController.getAllForJob(result.jobPosting.id);
  // The posting was deleted between the two reads → same 404 page
  if ("error" in applications) notFound();

  // Public page. Who may do what here (lib/auth/permissions.ts): Edit / Delete — the owner or an
  // admin; the applicants' names — an admin only; Apply — a logged-in graduate, for themselves, and
  // never to their own posting (question 46).
  const viewer = await currentViewer();
  const ownerName = await JobPostingController.ownerName(result.jobPosting);
  let myApplication;
  if (viewer && canApply(viewer)) {
    const mine = await ApplicationController.getAllForUser(viewer.id);
    myApplication = "error" in mine ? undefined : mine.applications.find((a) => a.jobPostingId === result.jobPosting.id);
  }

  return (
    <PageContainer overlap band={<PageBand overlap back={{ href: "/jobs", label: "All job postings" }} eyebrow="Job posting" />}>
      <JobPostingDetailView
        jobPosting={result.jobPosting}
        applicationCount={applications.applications.length}
        deleteAction={deleteJobPostingAction}
        canEdit={canEditJobPosting(viewer, result.jobPosting)}
        ownerName={ownerName}
      />
      {canSeeApplicants(viewer, result.jobPosting) ? (
        <JobApplicationsView
          applications={applications.applications}
          // removing: the applicant or an admin — the owner may accept or reject, not remove
          canRemove={(application) => canWithdrawApplication(viewer, application)}
          statuses={ApplicationController.STATUSES}
          updateStatusAction={updateApplicationStatusAction}
          deleteAction={deleteApplicationAction}
        />
      ) : viewer === null || canApply(viewer) ? (
        <JobApplyPanel
          jobPostingId={result.jobPosting.id}
          mode={viewer === null ? "guest" : canApplyTo(viewer, result.jobPosting) ? "graduate" : "own"}
          myApplication={myApplication}
          applyAction={createApplicationAction}
          withdrawAction={deleteApplicationAction}
        />
      ) : null}
    </PageContainer>
  );
}
