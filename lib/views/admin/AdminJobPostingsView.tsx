import type { AdminJobPosting } from "@/lib/models/jobPosting";
import { formatShortDate } from "../announcements/formatDate";
import { ButtonLink } from "../ui/Button";
import EmptyState from "../ui/EmptyState";
import { RowActions, Table, TableBody, TableHead, Td, Th, Tr } from "../ui/Table";
import TextLink from "../ui/TextLink";
import DeleteJobPostingButton, { type DeleteJobPostingState } from "../jobs/DeleteJobPostingButton";
import OwnerForm from "./OwnerForm";

// View: the admin panel's job postings table (/admin/jobs): title and company, the owner (the
// OwnerForm: any person, or "No owner"), the number of applications, the date, and Edit / Delete.
// Markup only: the page passes the postings, the people who can be owners and the Server Actions.

type State = { error?: string; message?: string };
type Props = {
  jobPostings: AdminJobPosting[];
  people: { id: number; name: string; email?: string }[];
  setOwnerAction: (jobPostingId: number, state: State, formData: FormData) => Promise<State>;
  deleteAction: (jobPostingId: number, state: DeleteJobPostingState, formData: FormData) => Promise<DeleteJobPostingState>;
};

export default function AdminJobPostingsView({ jobPostings, people, setOwnerAction, deleteAction }: Props) {
  if (jobPostings.length === 0) {
    return <EmptyState title="No job postings yet.">Members post jobs from the Jobs page.</EmptyState>;
  }
  return (
    <Table>
      <TableHead>
        <Th>Job posting</Th>
        <Th>Owner</Th>
        <Th numeric>Applications</Th>
        <Th>Posted</Th>
        <Th align="right">Actions</Th>
      </TableHead>
      <TableBody>
        {jobPostings.map((posting) => (
          <Tr key={posting.id}>
            <Td className="min-w-48">
              <TextLink href={`/jobs/${posting.id}`}>{posting.title}</TextLink>
              <div className="text-muted">{posting.company || "Company: Not given"}</div>
            </Td>
            <Td className="[&_select]:min-w-44">
              <div className="mb-1 text-muted">{posting.ownerName ?? "No owner"}</div>
              <OwnerForm
                key={posting.createdBy ?? "none"}
                jobPostingId={posting.id}
                title={posting.title}
                ownerId={posting.createdBy}
                people={people}
                action={setOwnerAction}
              />
            </Td>
            <Td numeric>{posting.applicationCount}</Td>
            <Td className="whitespace-nowrap text-muted">{formatShortDate(posting.createdAt)}</Td>
            <Td align="right">
              <RowActions>
                <ButtonLink href={`/jobs/${posting.id}/edit`} variant="secondary" size="sm">
                  Edit
                </ButtonLink>
                <DeleteJobPostingButton jobPostingId={posting.id} title={posting.title} action={deleteAction} />
              </RowActions>
            </Td>
          </Tr>
        ))}
      </TableBody>
    </Table>
  );
}
