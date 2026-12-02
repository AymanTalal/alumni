import type { ApplicationStatus, ApplicationWithUser } from "@/lib/models/application";
import { formatShortDate } from "../announcements/formatDate";
import Avatar from "../ui/Avatar";
import { StatusBadge } from "../ui/Badge";
import EmptyState from "../ui/EmptyState";
import { UsersIcon } from "../ui/icons";
import Panel from "../ui/Panel";
import { RowActions, Table, TableBody, TableHead, Td, Th, Tr } from "../ui/Table";
import TextLink from "../ui/TextLink";
import type { ApplicationFormState } from "./ApplicationCreateForm";
import ApplicationStatusForm from "./ApplicationStatusForm";
import DeleteApplicationButton, { type DeleteApplicationState } from "./DeleteApplicationButton";

// View: the "Applicants" panel of a job posting's page — shown to an ADMIN and to the posting's OWNER
// (lib/auth/permissions.ts: see a posting's applicants, Q47). Both may change a status; only an admin
// may remove an application (`canRemove`). DESIGN.md §9: a Panel with the table — a management list keeps the
// table — or the empty state. Markup and styling only, no data logic: the page gets the applications
// (already joined with their users) from ApplicationController and passes them in, with the Server
// Actions.
//   - the applicants in the shared table: avatar + name (→ /users/{id}) with email and applied date under
//     it, a status badge, and the row actions (the status dropdown + Update, secondary; Remove,
//     danger, asks first) — never a primary button in a row
//   - nobody applied yet: the empty state
// There is no "Add application" form: graduates apply for themselves (JobApplyPanel), and an admin
// may not apply.

type Props = {
  applications: ApplicationWithUser[];
  canRemove: (application: ApplicationWithUser) => boolean; // canWithdrawApplication: the applicant or an admin — not the owner
  statuses: readonly ApplicationStatus[];
  updateStatusAction: (
    applicationId: number,
    state: ApplicationFormState,
    formData: FormData,
  ) => Promise<ApplicationFormState>;
  deleteAction: (
    applicationId: number,
    state: DeleteApplicationState,
    formData: FormData,
  ) => Promise<DeleteApplicationState>;
};

export default function JobApplicationsView({ applications, canRemove, statuses, updateStatusAction, deleteAction }: Props) {
  return (
    <Panel
      title="Applicants"
      icon={<UsersIcon />}
      count={applications.length === 1 ? "1 application" : `${applications.length} applications`}
    >
      {applications.length === 0 ? (
        <EmptyState title="No one has applied yet.">
          Graduates apply from this page once they are logged in.
        </EmptyState>
      ) : (
        <Table>
          <TableHead>
            <Th>Applicant</Th>
            <Th>Status</Th>
            <Th align="right">Actions</Th>
          </TableHead>
          <TableBody>
            {applications.map((application) => (
              <Tr key={application.id}>
                <Td className="min-w-52">
                  <div className="flex items-center gap-3">
                    <Avatar name={application.user.name} size="sm" photoUrl={application.user.photoUrl} />
                    <div className="min-w-0">
                      <TextLink href={`/users/${application.user.id}`}>{application.user.name}</TextLink>
                      <div className="text-muted">
                        {application.user.email ? `${application.user.email} · ` : ""}
                        Applied {formatShortDate(application.createdAt)}
                      </div>
                    </div>
                  </div>
                </Td>
                <Td>
                  <StatusBadge status={application.status} />
                </Td>
                {/* The status dropdown keeps a readable width (the narrow table would squeeze it) */}
                <Td align="right" className="[&_select]:min-w-28">
                  <RowActions>
                    <ApplicationStatusForm
                      // key: a new status remounts the form, so its dropdown shows the saved status
                      key={application.status}
                      applicationId={application.id}
                      status={application.status}
                      statuses={statuses}
                      action={updateStatusAction}
                    />
                    {canRemove(application) && (
                      <DeleteApplicationButton
                        applicationId={application.id}
                        applicantName={application.user.name}
                        action={deleteAction}
                      />
                    )}
                  </RowActions>
                </Td>
              </Tr>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  );
}
