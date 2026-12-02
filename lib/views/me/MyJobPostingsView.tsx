import type { ApplicationStatus, ApplicationWithUser } from "@/lib/models/application";
import type { AdminJobPosting } from "@/lib/models/jobPosting";
import { formatShortDate } from "../announcements/formatDate";
import ApplicationStatusForm from "../applications/ApplicationStatusForm";
import DeleteJobPostingButton, { type DeleteJobPostingState } from "../jobs/DeleteJobPostingButton";
import Avatar from "../ui/Avatar";
import { ButtonLink } from "../ui/Button";
import Chip from "../ui/Chip";
import EmptyState from "../ui/EmptyState";
import { BriefcaseIcon } from "../ui/icons";
import Panel from "../ui/Panel";
import { RowActions, Table, TableBody, TableHead, Td, Th, Tr } from "../ui/Table";
import TextLink from "../ui/TextLink";

// View: "My job postings" on /me/jobs — one Panel per posting I own: its title (a link), the
// applications count, Edit and Delete, and its applicants (name, status, date) with the status form —
// as the owner I may accept or reject them (ddd.md, question 47). Empty: one action, "Post a job".
// Markup only: the page passes MY postings (from the login) and the Server Actions.

type StatusState = { error?: string; message?: string };
type Props = {
  jobPostings: (AdminJobPosting & { applicants: ApplicationWithUser[] })[];
  statuses: readonly ApplicationStatus[];
  updateStatusAction: (applicationId: number, state: StatusState, formData: FormData) => Promise<StatusState>;
  deleteAction: (jobPostingId: number, state: DeleteJobPostingState, formData: FormData) => Promise<DeleteJobPostingState>;
};

export default function MyJobPostingsView({ jobPostings, statuses, updateStatusAction, deleteAction }: Props) {
  if (jobPostings.length === 0) {
    return (
      <EmptyState title="You haven't posted any jobs yet." action={{ href: "/jobs/new", label: "Post a job" }}>
        Share a job with IU graduates. Their applications will show up here.
      </EmptyState>
    );
  }
  return (
    <>
      {jobPostings.map((posting) => (
        <Panel
          key={posting.id}
          title={posting.title}
          icon={<BriefcaseIcon />}
          iconTone="accent"
          count={posting.applicationCount === 1 ? "1 application" : `${posting.applicationCount} applications`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <Chip>{posting.company || "Company: Not given"}</Chip>
              <span>Posted {formatShortDate(posting.createdAt)}</span>
              <TextLink href={`/jobs/${posting.id}`} className="text-sm">
                View the posting
              </TextLink>
            </div>
            <RowActions>
              <ButtonLink href={`/jobs/${posting.id}/edit`} variant="secondary" size="sm">
                Edit
              </ButtonLink>
              <DeleteJobPostingButton jobPostingId={posting.id} title={posting.title} action={deleteAction} />
            </RowActions>
          </div>

          <div className="mt-5">
            {posting.applicants.length === 0 ? (
              <p className="text-sm text-muted">No one has applied yet.</p>
            ) : (
              <Table>
                <TableHead>
                  <Th>Applicant</Th>
                  <Th>Status</Th>
                  <Th>Applied</Th>
                </TableHead>
                <TableBody>
                  {posting.applicants.map((application) => (
                    <Tr key={application.id}>
                      <Td className="min-w-52">
                        <div className="flex items-center gap-3">
                          <Avatar name={application.user.name} size="sm" photoUrl={application.user.photoUrl} />
                          <div className="min-w-0">
                            <TextLink href={`/users/${application.user.id}`}>{application.user.name}</TextLink>
                            <div className="text-muted">{application.user.email ?? "Email: Not given"}</div>
                          </div>
                        </div>
                      </Td>
                      <Td className="[&_select]:min-w-28">
                        <ApplicationStatusForm
                          key={application.status}
                          applicationId={application.id}
                          status={application.status}
                          statuses={statuses}
                          action={updateStatusAction}
                        />
                      </Td>
                      <Td className="whitespace-nowrap text-muted">{formatShortDate(application.createdAt)}</Td>
                    </Tr>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </Panel>
      ))}
    </>
  );
}
