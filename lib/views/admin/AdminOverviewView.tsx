import type { Announcement } from "@/lib/models/announcement";
import type { ApplicationStatus, ApplicationWithDetails } from "@/lib/models/application";
import type { JobPosting } from "@/lib/models/jobPosting";
import type { User } from "@/lib/models/user";
import { formatShortDate } from "../announcements/formatDate";
import { StatusBadge } from "../ui/Badge";
import {
  BriefcaseIcon,
  CheckIcon,
  ClipboardIcon,
  ClockIcon,
  CrossIcon,
  MegaphoneIcon,
  UserIcon,
  UsersIcon,
} from "../ui/icons";
import Panel from "../ui/Panel";
import StatsStrip from "../ui/StatsStrip";
import TextLink from "../ui/TextLink";

// View: the admin overview (/admin): the counts — people (admins, graduates), job postings,
// announcements, and applications by status — then the newest items of each kind, each panel with a
// "See all" link to its admin page. Real data only (AdminController.overview). Markup only.

type Props = {
  counts: {
    users: number;
    admins: number;
    graduates: number;
    jobPostings: number;
    announcements: number;
    applications: Record<ApplicationStatus, number>;
  };
  newest: {
    users: User[];
    jobPostings: JobPosting[];
    applications: ApplicationWithDetails[];
    announcements: Announcement[];
  };
};

function List({ empty, children }: { empty: string; children: React.ReactNode[] }) {
  if (children.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  return <ul className="flex flex-col divide-y divide-border">{children}</ul>;
}

export default function AdminOverviewView({ counts, newest }: Props) {
  return (
    <>
      <StatsStrip
        bare
        items={[
          { label: "People", value: counts.users, icon: <UsersIcon size={18} /> },
          { label: "Admins", value: counts.admins, icon: <UserIcon size={18} /> },
          { label: "Graduates", value: counts.graduates, icon: <UsersIcon size={18} /> },
          { label: "Job postings", value: counts.jobPostings, icon: <BriefcaseIcon size={18} /> },
          { label: "Announcements", value: counts.announcements, icon: <MegaphoneIcon size={18} /> },
        ]}
      />
      <StatsStrip
        bare
        columns={3}
        items={[
          { label: "Pending applications", value: counts.applications.pending, icon: <ClockIcon size={18} /> },
          { label: "Accepted applications", value: counts.applications.accepted, icon: <CheckIcon size={18} /> },
          { label: "Rejected applications", value: counts.applications.rejected, icon: <CrossIcon size={18} /> },
        ]}
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <Panel title="Newest people" compact icon={<UsersIcon />} seeAll={{ href: "/admin/users", label: "See all" }}>
          <List empty="No people yet.">
            {newest.users.map((user) => (
              <li key={user.id} className="flex items-center justify-between gap-3 py-2.5">
                <TextLink href={`/users/${user.id}`} className="truncate">{user.name}</TextLink>
                <span className="truncate text-sm text-muted">{user.department || "Department: Not given"}</span>
              </li>
            ))}
          </List>
        </Panel>

        <Panel title="Newest job postings" compact icon={<BriefcaseIcon />} iconTone="accent" seeAll={{ href: "/admin/jobs", label: "See all" }}>
          <List empty="No job postings yet.">
            {newest.jobPostings.map((posting) => (
              <li key={posting.id} className="flex items-center justify-between gap-3 py-2.5">
                <TextLink href={`/jobs/${posting.id}`} className="truncate">{posting.title}</TextLink>
                <span className="shrink-0 text-sm text-muted">{formatShortDate(posting.createdAt)}</span>
              </li>
            ))}
          </List>
        </Panel>

        <Panel title="Newest applications" compact icon={<ClipboardIcon />} iconTone="neutral" seeAll={{ href: "/admin/applications", label: "See all" }}>
          <List empty="No applications yet.">
            {newest.applications.map((application) => (
              <li key={application.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0 truncate text-sm">
                  <TextLink href={`/users/${application.user.id}`}>{application.user.name}</TextLink>
                  <span className="text-muted"> → </span>
                  <TextLink href={`/jobs/${application.jobPosting.id}`}>{application.jobPosting.title}</TextLink>
                </span>
                <StatusBadge status={application.status} />
              </li>
            ))}
          </List>
        </Panel>

        <Panel title="Newest announcements" compact icon={<MegaphoneIcon />} seeAll={{ href: "/admin/announcements", label: "See all" }}>
          <List empty="No announcements yet.">
            {newest.announcements.map((announcement) => (
              <li key={announcement.id} className="flex items-center justify-between gap-3 py-2.5">
                <TextLink href={`/announcements/${announcement.id}`} className="truncate">{announcement.title}</TextLink>
                <span className="shrink-0 text-sm text-muted">{formatShortDate(announcement.createdAt)}</span>
              </li>
            ))}
          </List>
        </Panel>
      </div>
    </>
  );
}
