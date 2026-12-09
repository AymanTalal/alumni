import Image from "next/image";
import Link from "next/link";
import type { MenuItem } from "@/lib/navigation";
import { getVersion } from "@/lib/version";
import { pageWidthClasses } from "./PageContainer";

// Shared UI: the footer on every page (rendered by app/layout.tsx, below the page) — DESIGN.md §9.
// The action green with white text (6.0:1), the yellow accent as a thin line along its top, the
// university logo, "IU Alumni · İstanbul Üniversitesi", the promise and the links — ONLY the menu items
// the layout passes in (lib/navigation.ts, menuFor(viewer, "footer")); no menu item is written here.
// "Log out" is a form button (a POST), styled like the other links. Below, a small quiet line shows
// the running version: "Version abc1234 · built 9 Dec 2026" ("Version dev" without a commit id). Our colors only.

const linkClasses = "rounded-control text-on-primary/90 underline-offset-4 hover:text-on-primary hover:underline";

type Props = { items: MenuItem[]; logoutAction: () => Promise<void> };

export default function SiteFooter({ items, logoutAction }: Props) {
  const version = getVersion();
  const built = version.builtAt ? new Date(version.builtAt) : null;
  const builtText = built && !Number.isNaN(built.getTime())
    ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Istanbul" }).format(built)
    : null;
  return (
    <footer className="mt-auto bg-action text-on-primary">
      <div className="h-1 bg-accent" aria-hidden="true" />
      <div className={`${pageWidthClasses()} flex flex-col gap-6 py-8 sm:flex-row sm:items-start sm:justify-between`}>
        <div className="flex items-start gap-3">
          <Image src="/logo.png" alt="İstanbul Üniversitesi logo" width={36} height={36} />
          <div className="leading-tight">
            <p className="font-semibold">IU Alumni · İstanbul Üniversitesi</p>
            <p className="mt-1 text-sm text-on-primary/90">Every IU graduate, one step away.</p>
          </div>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {items.map((item) => (
              <li key={item.id}>
                {item.kind === "logout" ? (
                  <form action={logoutAction}>
                    <button type="submit" className={`${linkClasses} cursor-pointer`}>
                      {item.label}
                    </button>
                  </form>
                ) : (
                  <Link href={item.href} className={linkClasses}>
                    {item.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <p className={`${pageWidthClasses()} pb-5 text-xs text-on-primary/80`}>
        Version {version.commit}
        {builtText && <> · built {builtText}</>}
      </p>
    </footer>
  );
}
