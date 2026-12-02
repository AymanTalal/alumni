"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { MenuItem } from "@/lib/navigation";
import Avatar from "./Avatar";
import { buttonClasses } from "./Button";
import { ChevronDownIcon } from "./icons";

// Shared UI: the account part of the header — ONLY the account items the menu list gives it
// (lib/navigation.ts); no menu item is written here.
//   layout "bar" (wide screens):
//     - a logged-in user: ONE menu opened from their initials and name — My profile, My applications
//       (a graduate), Admin (an admin), and Log out at the bottom. It is a native <details>: the
//       summary is a real button (Enter / Space open it, and it works without JavaScript); Escape
//       closes it and gives the focus back to the button; a click outside closes it; a new page
//       closes it (the header keys it by the path)
//     - a guest: "Log in" (a quiet link) and "Create account" (a secondary button)
//   layout "column" (the phone menu): the same items as a plain list
// "Log out" is a form that posts the logout Server Action — never a link.
// Never a primary button: the page keeps its own one primary button (DESIGN.md). Keyboard focus shows
// the shared ring. Markup and styling only (plus closing the menu).

type Props = {
  items: MenuItem[]; // the account items for this viewer
  currentId?: string;
  userName?: string;
  userPhotoUrl?: string;
  logoutAction: () => Promise<void>;
  layout: "bar" | "column";
};

const linkClasses = (current: boolean) =>
  `rounded-control px-2.5 py-1.5 text-sm font-medium transition-colors ${
    current ? "bg-primary-soft text-primary-hover" : "text-muted hover:bg-subtle hover:text-ink"
  }`;

function LogoutForm({ label, logoutAction, wide }: { label: string; logoutAction: () => Promise<void>; wide?: boolean }) {
  return (
    <form action={logoutAction}>
      <button type="submit" className={wide ? `${linkClasses(false)} w-full cursor-pointer text-left` : buttonClasses("secondary", "sm")}>
        {label}
      </button>
    </form>
  );
}

// The logged-in user's menu (wide screens)
function UserMenu({ items, currentId, userName, userPhotoUrl, logoutAction }: Omit<Props, "layout"> & { userName: string }) {
  const menu = useRef<HTMLDetailsElement>(null);

  // A click outside the open menu closes it
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const details = menu.current;
      if (details?.open && !details.contains(event.target as Node)) details.open = false;
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const links = items.filter((item) => item.kind !== "logout");
  const logout = items.find((item) => item.kind === "logout");

  return (
    <details
      ref={menu}
      className="group relative"
      onKeyDown={(event) => {
        if (event.key === "Escape" && menu.current?.open) {
          menu.current.open = false;
          menu.current.querySelector("summary")?.focus();
        }
      }}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-control py-1 pr-2 pl-1 text-sm font-medium text-ink transition-colors hover:bg-subtle group-open:bg-subtle [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true">
          <Avatar name={userName} size="sm" photoUrl={userPhotoUrl} />
        </span>
        <span className="max-w-40 truncate">{userName}</span>
        <span className="sr-only">— account menu</span>
        <ChevronDownIcon size={16} className="text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-56 rounded-card border border-border bg-surface p-1.5 shadow-card-hover">
        <ul className="flex flex-col gap-0.5">
          {links.map((item) => (
            <li key={item.id}>
              <Link href={item.href} aria-current={item.id === currentId ? "page" : undefined} className={`${linkClasses(item.id === currentId)} block`}>
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        {logout && (
          <div className="mt-1.5 border-t border-border pt-1.5">
            <LogoutForm label={logout.label} logoutAction={logoutAction} wide />
          </div>
        )}
      </div>
    </details>
  );
}

export default function AccountMenu({ items, currentId, userName, userPhotoUrl, logoutAction, layout }: Props) {
  if (items.length === 0) return null;
  if (layout === "bar" && userName) {
    return <UserMenu items={items} currentId={currentId} userName={userName} userPhotoUrl={userPhotoUrl} logoutAction={logoutAction} />;
  }
  return (
    <ul className={layout === "bar" ? "flex items-center gap-1" : "flex flex-col items-start gap-1"}>
      {items.map((item) => {
        const current = item.id === currentId;
        if (item.kind === "logout") {
          return (
            <li key={item.id} className="mt-1">
              <LogoutForm label={item.label} logoutAction={logoutAction} />
            </li>
          );
        }
        if (item.kind === "button") {
          return (
            <li key={item.id}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={`${buttonClasses("secondary", "sm")} ${current ? "border-primary text-primary-hover" : ""}`}
              >
                {item.label}
              </Link>
            </li>
          );
        }
        return (
          <li key={item.id}>
            <Link href={item.href} aria-current={current ? "page" : undefined} className={`${linkClasses(current)} inline-block`}>
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
