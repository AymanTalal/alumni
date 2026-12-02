"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { currentItemId, type MenuItem } from "@/lib/navigation";
import AccountMenu from "./AccountMenu";
import { buttonClasses } from "./Button";

// Shared UI: the header's menu — the main navigation and the account part — built ONLY from the menu
// items the layout passes in (lib/navigation.ts decides which items this viewer sees, through
// lib/auth/permissions.ts). No menu item is written here. Markup and styling only.
//   - wide screens (lg and up): the main links on ONE row next to the logo, then the account part — for
//     a logged-in user ONE menu under their avatar and name (AccountMenu), for a guest Log in and
//     Create account
//   - narrower screens: a "Menu" button (a native <details>, so it also works without JavaScript) that opens the
//     same links as a list; it closes again on every new page (keyed by the path)
// The current page is highlighted and marked aria-current="page" (the best-matching item). Keyboard
// focus shows the shared ring (app/globals.css). A Client Component only because usePathname runs in
// the browser.

type Props = {
  items: MenuItem[]; // this viewer's header items (main and account)
  userName?: string;
  userPhotoUrl?: string;
  logoutAction: () => Promise<void>;
};

const linkClasses = (current: boolean) =>
  `rounded-control px-2.5 py-1.5 text-sm font-medium transition-colors ${
    current ? "bg-primary-soft text-primary-hover" : "text-muted hover:bg-subtle hover:text-ink"
  }`;

function MainLinks({ items, currentId, layout }: { items: MenuItem[]; currentId?: string; layout: "row" | "column" }) {
  return (
    <ul className={layout === "row" ? "flex flex-nowrap gap-0.5" : "flex flex-col gap-1"}>
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={item.href}
            aria-current={item.id === currentId ? "page" : undefined}
            className={`${linkClasses(item.id === currentId)} ${layout === "column" ? "block" : "inline-block whitespace-nowrap"}`}
          >
            {item.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function NavLinks({ items, userName, userPhotoUrl, logoutAction }: Props) {
  const pathname = usePathname();
  const currentId = currentItemId(items, pathname);
  const main = items.filter((item) => item.group === "main");
  const account = items.filter((item) => item.group === "account");

  return (
    <>
      {/* Wide screens (lg and up): the main links on ONE row, then the account menu */}
      <div className="ml-auto hidden flex-nowrap items-center gap-3 lg:flex">
        <nav aria-label="Main">
          <MainLinks items={main} currentId={currentId} layout="row" />
        </nav>
        {/* keyed by the path: a new page closes the account menu */}
        <AccountMenu key={pathname} items={account} currentId={currentId} userName={userName} userPhotoUrl={userPhotoUrl} logoutAction={logoutAction} layout="bar" />
      </div>

      {/* A phone: the Menu button; a new page (path) remounts it closed */}
      <details key={pathname} className="group lg:hidden open:basis-full">
        <summary
          className={`${buttonClasses("secondary", "sm")} ml-auto flex! w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
        >
          <span aria-hidden="true" className="group-open:hidden">☰</span>
          <span aria-hidden="true" className="hidden group-open:inline">✕</span>
          Menu
        </summary>
        <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
          <nav aria-label="Main">
            <MainLinks items={main} currentId={currentId} layout="column" />
          </nav>
          <AccountMenu items={account} currentId={currentId} userName={userName} userPhotoUrl={userPhotoUrl} logoutAction={logoutAction} layout="column" />
        </div>
      </details>
    </>
  );
}
