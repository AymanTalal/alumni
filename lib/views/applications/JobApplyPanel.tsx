import type { Application } from "@/lib/models/application";
import { formatShortDate } from "../announcements/formatDate";
import { StatusBadge } from "../ui/Badge";
import { ButtonLink } from "../ui/Button";
import { ClipboardIcon } from "../ui/icons";
import Panel from "../ui/Panel";
import ApplicationCreateForm, { type ApplicationFormState } from "./ApplicationCreateForm";
import DeleteApplicationButton, { type DeleteApplicationState } from "./DeleteApplicationButton";

// View: the "Apply" panel of a job posting's page, for everyone who isn't an admin (an admin sees
// the Applicants panel instead, and may not apply — lib/auth/permissions.ts):
//   - a guest:                 "Log in to apply." with a Log in button that comes back here
//   - a graduate, not applied: the Apply button (the page's ONE primary button)
//   - a graduate who applied:  their application's status and date, and Withdraw (danger, asks first)
//   - the posting's owner:     "You can't apply to your own job posting." (question 46) — no button
// The applicant is always the logged-in user: the server decides it, not this panel. Markup only.

type Props = {
  jobPostingId: number;
  mode: "guest" | "graduate" | "own";
  myApplication?: Application; // the logged-in graduate's application to this posting, if any
  applyAction: (jobPostingId: number, state: ApplicationFormState) => Promise<ApplicationFormState>;
  withdrawAction: (
    applicationId: number,
    state: DeleteApplicationState,
    formData: FormData,
  ) => Promise<DeleteApplicationState>;
};

export default function JobApplyPanel({ jobPostingId, mode, myApplication, applyAction, withdrawAction }: Props) {
  if (mode === "guest") {
    return (
      <Panel title="Apply" icon={<ClipboardIcon />} description="Log in to apply for this job.">
        <ButtonLink href={`/login?next=${encodeURIComponent(`/jobs/${jobPostingId}`)}`}>Log in to apply</ButtonLink>
      </Panel>
    );
  }

  if (myApplication) {
    return (
      <Panel title="Your application" icon={<ClipboardIcon />}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <StatusBadge status={myApplication.status} />
            Applied {formatShortDate(myApplication.createdAt)}
          </p>
          <DeleteApplicationButton
            applicationId={myApplication.id}
            applicantName="your"
            label="Withdraw"
            question="Withdraw your application? This can't be undone."
            action={withdrawAction}
          />
        </div>
      </Panel>
    );
  }

  if (mode === "own") {
    return (
      <Panel title="Apply" icon={<ClipboardIcon />}>
        <p className="text-sm text-muted">You can&apos;t apply to your own job posting.</p>
      </Panel>
    );
  }

  return (
    <Panel title="Apply" icon={<ClipboardIcon />} description="Your profile is sent with your application.">
      <ApplicationCreateForm jobPostingId={jobPostingId} action={applyAction} />
    </Panel>
  );
}
