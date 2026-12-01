import type { Announcement } from "@/lib/models/announcement";
import { formatShortDate } from "../announcements/formatDate";
import { ButtonLink } from "../ui/Button";
import EmptyState from "../ui/EmptyState";
import { RowActions, Table, TableBody, TableHead, Td, Th, Tr } from "../ui/Table";
import TextLink from "../ui/TextLink";
import DeleteAnnouncementButton, { type DeleteAnnouncementState } from "../announcements/DeleteAnnouncementButton";

// View: the admin panel's announcements table (/admin/announcements): title, author, date, and Edit
// / Delete. Creating and editing use the announcement forms (/announcements/new, /announcements/{id}/
// edit — admin only). Markup only: the page passes the announcements and the delete Server Action.

type Props = {
  announcements: Announcement[];
  deleteAction: (announcementId: number, state: DeleteAnnouncementState, formData: FormData) => Promise<DeleteAnnouncementState>;
};

export default function AdminAnnouncementsView({ announcements, deleteAction }: Props) {
  if (announcements.length === 0) {
    return (
      <EmptyState title="No announcements yet." action={{ href: "/announcements/new", label: "Post an announcement" }}>
        Share the first news with our graduates.
      </EmptyState>
    );
  }
  return (
    <Table>
      <TableHead>
        <Th>Announcement</Th>
        <Th>Author</Th>
        <Th>Posted</Th>
        <Th align="right">Actions</Th>
      </TableHead>
      <TableBody>
        {announcements.map((announcement) => (
          <Tr key={announcement.id}>
            <Td className="min-w-56">
              <TextLink href={`/announcements/${announcement.id}`}>{announcement.title}</TextLink>
            </Td>
            <Td className="text-muted">{announcement.author || "Not given"}</Td>
            <Td className="whitespace-nowrap text-muted">{formatShortDate(announcement.createdAt)}</Td>
            <Td align="right">
              <RowActions>
                <ButtonLink href={`/announcements/${announcement.id}/edit`} variant="secondary" size="sm">
                  Edit
                </ButtonLink>
                <DeleteAnnouncementButton announcementId={announcement.id} title={announcement.title} action={deleteAction} />
              </RowActions>
            </Td>
          </Tr>
        ))}
      </TableBody>
    </Table>
  );
}
