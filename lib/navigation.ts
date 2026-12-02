// THE MENU — every menu item of the site, in ONE list (DESIGN.md, "Navigation"). The header (main
// navigation and account part) and the footer are built from it; no menu item is written anywhere
// else.
//
// Each item says WHO sees it by asking lib/auth/permissions.ts — the same functions the server uses
// before it opens the page — so the menu and the server can't disagree: a link is never shown to a
// role the server would refuse. The menu only HIDES links; every page still checks for itself.
//
//   viewer = the logged-in account, or null for a guest (lib/auth/session.ts, role from the database)
//
// | item                 | guest | graduate | admin | where            |
// | Home                 | yes   | yes      | yes   | header, footer   |
// | Jobs                 | yes   | yes      | yes   | header, footer   |
// | Announcements        | yes   | yes      | yes   | header, footer   |
// | Graduates & students | –     | yes      | yes   | header, footer   |
// | Applications (all)   | –     | –        | yes (/applications) | header, footer |
// | My profile (/me)     | –     | yes      | yes   | header (account menu), footer |
// | My applications      | –     | yes (/me/applications) | – | header (account menu), footer |
// | Admin                | –     | –        | yes   | header (account menu), footer |
// | Log in               | yes   | –        | –     | header (account), footer |
// | Create account       | yes   | –        | –     | header (account), footer |
// | Log out              | –     | yes      | yes   | header (account menu, last), footer |
// | About                | yes   | yes      | yes   | footer           |
// | API docs             | yes   | yes      | yes   | footer           |
// No HTTP or React here: plain data in, plain data out (safe to pass to Client Components).

import {
  canApply,
  canSeeAllApplications,
  canSeeUsers,
  canSignUp,
  canUseAdmin,
  canUseOwnAccount,
  type Viewer,
} from "@/lib/auth/permissions";

export type MenuPlace = "header" | "footer";
// "main": the header's navigation bar; "account": the header's account part (right side) — for a
// logged-in user one menu under the avatar and name, for a guest Log in and Create account
export type MenuGroup = "main" | "account";
// "link": a normal link; "button": a link that looks like a secondary button; "logout": a form button
// that posts the logout Server Action (logging out is a POST, never a link)
export type MenuKind = "link" | "button" | "logout";

type MenuItemDefinition = {
  id: string;
  label: string | ((viewer: Viewer) => string);
  href: string | ((viewer: NonNullable<Viewer>) => string);
  group: MenuGroup;
  kind?: MenuKind;
  places: MenuPlace[];
  // Who sees it — answered by lib/auth/permissions.ts wherever a rule exists
  visible: (viewer: Viewer) => boolean;
};

const BOTH: MenuPlace[] = ["header", "footer"];
const everyone = () => true;
const guestOnly = (viewer: Viewer) => viewer === null;

export const MENU: MenuItemDefinition[] = [
  { id: "home", label: "Home", href: "/", group: "main", places: BOTH, visible: everyone },
  { id: "jobs", label: "Jobs", href: "/jobs", group: "main", places: BOTH, visible: everyone },
  { id: "announcements", label: "Announcements", href: "/announcements", group: "main", places: BOTH, visible: everyone },
  { id: "users", label: "Graduates & students", href: "/users", group: "main", places: BOTH, visible: canSeeUsers },
  // An admin manages all applications (a graduate's own are in the account menu)
  { id: "applications", label: "Applications", href: "/applications", group: "main", places: BOTH, visible: canSeeAllApplications },
  // Account part — for a logged-in user the header shows these in ONE menu under their avatar and name,
  // Log out last. "My profile" is the personal area /me (always the logged-in user's own data).
  { id: "profile", label: "My profile", href: "/me", group: "account", places: BOTH, visible: canUseOwnAccount },
  { id: "my-applications", label: "My applications", href: "/me/applications", group: "account", places: BOTH, visible: canApply },
  { id: "admin", label: "Admin", href: "/admin", group: "account", places: BOTH, visible: canUseAdmin },
  { id: "login", label: "Log in", href: "/login", group: "account", places: BOTH, visible: guestOnly },
  {
    id: "register",
    label: "Create account",
    href: "/register",
    group: "account",
    kind: "button",
    places: BOTH,
    // the server lets guests (and admins) sign up; the menu offers it to guests only
    visible: (viewer) => guestOnly(viewer) && canSignUp(viewer),
  },
  { id: "logout", label: "Log out", href: "/", group: "account", kind: "logout", places: BOTH, visible: (viewer) => viewer !== null },
  // Footer only, for everyone
  { id: "about", label: "About", href: "/about", group: "main", places: ["footer"], visible: everyone },
  { id: "api-docs", label: "API docs", href: "/api/swagger", group: "main", places: ["footer"], visible: everyone },
];

// A menu item as the views get it: plain data, already decided for this viewer
export type MenuItem = { id: string; label: string; href: string; group: MenuGroup; kind: MenuKind };

// The items this viewer sees in this place, in the list's order
export function menuFor(viewer: Viewer, place: MenuPlace): MenuItem[] {
  return MENU.filter((item) => item.places.includes(place) && item.visible(viewer)).map((item) => ({
    id: item.id,
    label: typeof item.label === "function" ? item.label(viewer) : item.label,
    // items with a viewer-dependent href are only visible to a logged-in viewer
    href: typeof item.href === "function" ? item.href(viewer as NonNullable<Viewer>) : item.href,
    group: item.group,
    kind: item.kind ?? "link",
  }));
}

// Which item is the current page: the visible link whose href matches the path best (the longest
// match), so /me/applications highlights "My applications" and not "My profile" (/me), and "/" (Home)
// only matches the homepage itself.
export function currentItemId(items: MenuItem[], pathname: string): string | undefined {
  const matches = items.filter(
    ({ href, kind }) =>
      kind !== "logout" && (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`)),
  );
  return matches.sort((a, b) => b.href.length - a.href.length)[0]?.id;
}

// ---- Sub-navigation (tabs under a page band), also written only here ----
// The pages behind them check access themselves (requireLogin / requireAdmin); a tab is just a link.
export type Tab = { href: string; label: string };

// The personal area /me — the logged-in user's own pages
export const ME_TABS: Tab[] = [
  { href: "/me", label: "My profile" },
  { href: "/me/applications", label: "My applications" },
  { href: "/me/jobs", label: "My job postings" },
];

// The admin panel /admin (admins only)
export const ADMIN_TABS: Tab[] = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/jobs", label: "Job postings" },
  { href: "/admin/applications", label: "Applications" },
  { href: "/admin/announcements", label: "Announcements" },
  { href: "/admin/mail", label: "Mail" },
];
