import type { MailStatus } from "@/lib/controllers/MailTestController";
import { Badge } from "../ui/Badge";
import { MailIcon } from "../ui/icons";
import Panel from "../ui/Panel";

// View: the status card of the admin Mail page (/admin/mail) — the mail connection (Connected, Not
// reachable with the short reason, or Not configured), the sender address (MAIL_FROM) and the mail
// host. Never the account name, the password or any token: the controller doesn't even have them.
// Then a short note on the Mailtrap demo domain and on switching provider. Markup only.

const LABELS: Record<MailStatus["connection"], { text: string; tone: "primary" | "danger" | "neutral" }> = {
  connected: { text: "Connected", tone: "primary" },
  "not reachable": { text: "Not reachable", tone: "danger" },
  "not configured": { text: "Not configured", tone: "neutral" },
};

export default function AdminMailView({ status, children }: { status: MailStatus; children: React.ReactNode }) {
  const label = LABELS[status.connection];
  return (
    <div className="flex flex-col gap-6">
      <Panel title="Mail connection" icon={<MailIcon />}>
        <dl className="grid gap-4 text-sm sm:grid-cols-[10rem_1fr]">
          <dt className="font-medium text-muted">Connection</dt>
          <dd className="flex flex-wrap items-center gap-2">
            <Badge tone={label.tone}>{label.text}</Badge>
            {status.connection !== "connected" && status.reason && <span className="text-muted">{status.reason}</span>}
          </dd>
          <dt className="font-medium text-muted">Sender address</dt>
          <dd className="break-all text-ink">{status.from ?? "Not set"}</dd>
          <dt className="font-medium text-muted">Mail host</dt>
          <dd className="break-all text-ink">{status.host ?? "Not set"}</dd>
        </dl>
        <p className="mt-5 text-sm text-muted">
          With the Mailtrap demo domain, only the Mailtrap account&apos;s own email receives mail. Switching provider
          (Mailtrap, Brevo or another) is a change in <code>.env</code>, not in the code.
        </p>
      </Panel>
      {children}
    </div>
  );
}
