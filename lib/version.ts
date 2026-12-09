// The running version (Week 12): which commit is live, and when it was built. On Render the commit is
// in RENDER_GIT_COMMIT (read at run time); without it (your machine, plain Docker) the version is "dev".
// The build date is written into the code by `next build` (next.config.ts, BUILD_DATE), so it is the
// moment of THIS build; under `npm run dev` it is the moment the dev server started.
// Shown in the footer and in GET /api/health, so you can check that a push really went live.
// Not secret: a commit id and a date. Server-side only (the footer and the controller are server code).

export type Version = { commit: string; builtAt: string };

export function getVersion(): Version {
  const id = (process.env.RENDER_GIT_COMMIT ?? "").trim();
  return {
    commit: /^[0-9a-f]{7,40}$/i.test(id) ? id.slice(0, 7).toLowerCase() : "dev",
    builtAt: process.env.BUILD_DATE ?? "",
  };
}
