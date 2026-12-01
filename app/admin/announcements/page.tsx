import { connection } from "next/server";
import * as AdminController from "@/lib/controllers/AdminController";
import { requireAdmin } from "@/lib/middleware/auth";
import AdminAnnouncementsView from "@/lib/views/admin/AdminAnnouncementsView";
import AdminShell from "@/lib/views/admin/AdminShell";
import { ButtonLink } from "@/lib/views/ui/Button";
import { MegaphoneIcon } from "@/lib/views/ui/icons";
import Panel from "@/lib/views/ui/Panel";
import { deleteAnnouncementAction } from "../actions";

// Route: "/admin/announcements" — ADMIN ONLY (requireAdmin). The announcements table with Edit and
// Delete; the band's one primary button "Post an announcement" opens the announcement form.

export const metadata = { title: "Announcements · Admin" };

export default async function AdminAnnouncementsPage() {
  await connection();
  await requireAdmin("/admin/announcements");
  const announcements = await AdminController.announcements();

  return (
    <AdminShell
      title="Announcements"
      description="Post, edit and delete news for our graduates."
      actions={
        announcements.length > 0 ? (
          <ButtonLink href="/announcements/new" variant="onAction">
            Post an announcement
          </ButtonLink>
        ) : undefined
      }
    >
      <Panel
        title="All announcements"
        icon={<MegaphoneIcon />}
        count={announcements.length === 1 ? "1 announcement" : `${announcements.length} announcements`}
      >
        <AdminAnnouncementsView announcements={announcements} deleteAction={deleteAnnouncementAction} />
      </Panel>
    </AdminShell>
  );
}
