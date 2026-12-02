import Image from "next/image";
import Link from "next/link";
import type { MenuItem } from "@/lib/navigation";
import NavLinks from "./NavLinks";

// Shared UI: the header on every page (rendered by app/layout.tsx): the university logo and the
// project name (linking home), then the menu (NavLinks: the main navigation and the account part),
// built only from the menu items the layout passes in (lib/navigation.ts — who sees what is decided
// there, through lib/auth/permissions.ts). On a phone the menu folds into a "Menu" button.
// A thin yellow line from the logo's colors is the only use of the accent here.
// Markup and styling only: the layout passes in who is logged in and the logout Server Action.

type Props = {
  items: MenuItem[]; // this viewer's header menu (lib/navigation.ts, menuFor(viewer, "header"))
  userName?: string; // the logged-in user's name, for "My profile"
  userPhotoUrl?: string; // and their photo for the avatar (initials without one)
  logoutAction: () => Promise<void>;
};

export default function SiteHeader({ items, userName, userPhotoUrl, logoutAction }: Props) {
  // relative z-30: the header (and its account menu) paints above the page's raised cards (z-10)
  return (
    <header className="relative z-30 border-b border-border bg-surface/90 backdrop-blur">
      <div className="h-1 bg-accent" aria-hidden="true" />
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-3 rounded-control">
          <Image
            src="/logo.png"
            alt="İstanbul Üniversitesi logo"
            width={40}
            height={40}
            loading="eager"
          />
          <span className="leading-tight">
            <span className="block font-semibold text-ink">IU Alumni</span>
            <span className="block text-xs text-muted">İstanbul Üniversitesi</span>
          </span>
        </Link>
        <NavLinks items={items} userName={userName} userPhotoUrl={userPhotoUrl} logoutAction={logoutAction} />
      </div>
    </header>
  );
}
