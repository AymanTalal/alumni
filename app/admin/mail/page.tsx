import { connection } from "next/server";
import * as MailTestController from "@/lib/controllers/MailTestController";
import { requireAdmin } from "@/lib/middleware/auth";
import AdminMailView from "@/lib/views/admin/AdminMailView";
import AdminShell from "@/lib/views/admin/AdminShell";
import MailTestForm from "@/lib/views/admin/MailTestForm";
import { MailIcon } from "@/lib/views/ui/icons";
import Panel from "@/lib/views/ui/Panel";
import { sendTestEmailAction } from "../actions";

// Route: "/admin/mail" — ADMIN ONLY (requireAdmin: a guest → /login?next=/admin/mail, a graduate →
// the 403 page). The mail connection (MailTestController.status → the mail service's checkMail) and
// "Send a test email" (sendTestEmailAction, which checks the admin role itself too).

export const metadata = { title: "Mail · Admin" };

export default async function AdminMailPage() {
  await connection(); // always the current connection status
  const viewer = await requireAdmin("/admin/mail");
  const [status, defaultTo] = await Promise.all([MailTestController.status(), MailTestController.ownEmail(viewer)]);

  return (
    <AdminShell title="Mail" description="Check the mail connection and send a test email.">
      <AdminMailView status={status}>
        <Panel title="Send a test email" icon={<MailIcon />} description="The same test email as npm run mail:test, sent through our mail service.">
          <MailTestForm defaultTo={defaultTo} action={sendTestEmailAction} />
        </Panel>
      </AdminMailView>
    </AdminShell>
  );
}
