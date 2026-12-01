import ForbiddenView from "@/lib/views/ui/ForbiddenView";

// The 403 page: Next.js renders it (with status 403) when a page or a Server Action calls
// forbidden() — through allowOnly() in lib/middleware/auth.ts — for a logged-in user who may not do
// this. (A guest is sent to /login instead.) Needs experimental.authInterrupts in next.config.ts.

export const metadata = { title: "No access" };

export default function Forbidden() {
  return <ForbiddenView />;
}
