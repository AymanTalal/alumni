import type { ApplicationWithJobPosting } from "@/lib/models/application";
import { formatShortDate } from "../announcements/formatDate";
import DeleteApplicationButton, { type DeleteApplicationState } from "../applications/DeleteApplicationButton";
import { StatusBadge } from "../ui/Badge";
import EmptyState from "../ui/EmptyState";
import { Table, TableBody, TableHead, Td, Th, Tr } from "../ui/Table";
import TextLink from "../ui/TextLink";

// View: "My applications" on /me/applications — each job posting I applied to (a link to it, the
// company), the status badge, the date, and Withdraw (asks first). Empty: one action, "Browse job
// postings". Markup only: the page passes MY applications (from the login) and the Server Action.

type Props = {
  applications: ApplicationWithJobPosting[];
  withdrawAction: (applicationId: number, state: DeleteApplicationState, formData: FormData) => Promise<DeleteApplicationState>;
};

export default function MyApplicationsView({ applications, withdrawAction }: Props) {
  if (applications.length === 0) {
    return (
      <EmptyState title="You haven't applied to any job postings yet." action={{ href: "/jobs", label: "Browse job postings" }}>
        Find a job posting you like and apply from its page.
      </EmptyState>
    );
  }
  return (
    <Table>
      <TableHead>
        <Th>Job posting</Th>
        <Th>Status</Th>
        <Th>Applied</Th>
        <Th align="right">Actions</Th>
      </TableHead>
      <TableBody>
        {applications.map((application) => (
          <Tr key={application.id}>
            <Td className="min-w-48">
              <TextLink href={`/jobs/${application.jobPosting.id}`}>{application.jobPosting.title}</TextLink>
              <div className="text-muted">{application.jobPosting.company || "Company: Not given"}</div>
            </Td>
            <Td>
              <StatusBadge status={application.status} />
            </Td>
            <Td className="whitespace-nowrap text-muted">{formatShortDate(application.createdAt)}</Td>
            <Td align="right">
              <DeleteApplicationButton
                applicationId={application.id}
                applicantName="your"
                label="Withdraw"
                question={`Withdraw your application to "${application.jobPosting.title}"? This can't be undone.`}
                action={withdrawAction}
              />
            </Td>
          </Tr>
        ))}
      </TableBody>
    </Table>
  );
}
