import { connection } from "next/server";
import { canAddUser, canSeeUsers, canWriteAnnouncements } from "@/lib/auth/permissions";
import * as HomeController from "@/lib/controllers/HomeController";
import { currentViewer } from "@/lib/middleware/auth";
import HomeView from "@/lib/views/home/HomeView";

// Route: "/"  (file: app/page.tsx)
// GET / → Page → HomeController.getOverview (read-only: counts and the newest records from the
// Models) → rendered by HomeView: the name "IU Alumni" and its promise, one primary button
// ("Find a graduate"), a secondary way to the job postings, the numbers, the newest job postings
// and announcements, and the four sections. The browser tab shows "IU Alumni" (app/layout.tsx).

export default async function HomePage() {
  // Render on every request, so the numbers and lists are always current
  // (otherwise Next.js could render this page once at build time)
  await connection();

  const overview = await HomeController.getOverview();

  // HomeView renders the page's <main> itself: the full-width green hero band, then the content
  // What this viewer may see and do (lib/auth/permissions.ts): a guest sees no names (see users:
  // logged in only), so the people sections are left out; the counts stay (ddd.md, question 44)
  const viewer = await currentViewer();
  return (
    <HomeView
      {...overview}
      access={{
        loggedIn: viewer !== null,
        seePeople: canSeeUsers(viewer),
        addPeople: canAddUser(viewer),
        postAnnouncements: canWriteAnnouncements(viewer),
      }}
    />
  );
}
