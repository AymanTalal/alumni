"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Tab } from "@/lib/navigation";

// Shared UI: a small sub-navigation (tabs) under a page band — the admin panel and the personal area
// /me. The tabs come from lib/navigation.ts (ADMIN_TABS, ME_TABS); none is written here. The current
// tab is highlighted and marked aria-current="page" (the best-matching tab, so /me/jobs highlights
// "My job postings", not "My profile"). It wraps on a phone; keyboard focus shows the shared ring.
// Who may open a page is checked by the page itself, never by this menu. A Client Component only
// because usePathname runs in the browser. Markup and styling only.

export default function SubNav({ tabs, label }: { tabs: Tab[]; label: string }) {
  const pathname = usePathname();
  const current = tabs
    .filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1 rounded-card border border-border bg-surface p-1.5 shadow-card">
      {tabs.map(({ href, label: text }) => (
        <Link
          key={href}
          href={href}
          aria-current={href === current ? "page" : undefined}
          className={`rounded-control px-3 py-1.5 text-sm font-medium transition-colors ${
            href === current ? "bg-primary-soft text-primary-hover" : "text-muted hover:bg-subtle hover:text-ink"
          }`}
        >
          {text}
        </Link>
      ))}
    </nav>
  );
}
