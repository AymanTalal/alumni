import { connection } from "next/server";
import * as ApplicationController from "@/lib/controllers/ApplicationController";
import * as MeController from "@/lib/controllers/MeController";
import { requireLogin } from "@/lib/middleware/auth";
import MeShell from "@/lib/views/me/MeShell";
import MyJobPostingsView from "@/lib/views/me/MyJobPostingsView";
import { ButtonLink } from "@/lib/views/ui/Button";
import { deleteJobPostingAction, updateApplicationStatusAction } from "../actions";

// Route: "/me/jobs" — MY job postings (the ones I own): applications count, Edit, Delete, and their
// applicants with the status form (the owner may accept or reject — Q47). "Post a job" is the one
// primary button (in the band, or in the empty state). Logged in only; always the logged-in user's own.

export const metadata = { title: "My job postings" };

export default async function MyJobPostingsPage() {
  await connection();
  const viewer = await requireLogin("/me/jobs");
  const jobPostings = await MeController.jobPostings(viewer);

  return (
    <MeShell
      title="My job postings"
      description="The jobs you posted, and who applied."
      actions={
        jobPostings.length > 0 ? (
          <ButtonLink href="/jobs/new" variant="onAction">
            Post a job
          </ButtonLink>
        ) : undefined
      }
    >
      <MyJobPostingsView
        jobPostings={jobPostings}
        statuses={ApplicationController.STATUSES}
        updateStatusAction={updateApplicationStatusAction}
        deleteAction={deleteJobPostingAction}
      />
    </MeShell>
  );
}
