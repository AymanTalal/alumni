import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Week 12, going live: `next build` also writes .next/standalone — a small server.js with only the
  // files it needs (the docs' Docker way). The Dockerfile runs it; `npm run dev` doesn't use it.
  output: "standalone",
  // The moment of this build, written into the code by `next build` (lib/version.ts shows it)
  env: { BUILD_DATE: new Date().toISOString() },
  // Loaded from node_modules at run time instead of bundled, so the standalone output carries the
  // package itself: the container's own scripts (seed-admin.mjs, seed.mjs) import it too.
  serverExternalPackages: ["bcryptjs"],
  logging: {
    // `next dev` logs every incoming URL WITH its query string. The emailed links carry a secret
    // token (/verify-email?token=…, /reset-password?token=…), which must never reach a log — so the
    // dev request log skips those two pages. (Our own line from proxy.ts never logs the query; in
    // production Next.js doesn't log requests at all.)
    incomingRequests: { ignore: [/\/(verify-email|reset-password)(\?|$)/] },
  },
  images: {
    // Profile photos come from Cloudinary (lib/services/imageService.ts) and are shown with next/image
    // (lib/views/ui/Avatar.tsx). Only https and only Cloudinary's image host; any other address is
    // refused by next/image (and the Avatar shows initials for it).
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com", pathname: "/**" }],
  },
  experimental: {
    serverActions: {
      // A Server Action's body is limited to 1 MB by default. A profile photo may be up to 2 MB (the
      // rule is checked by the User Model, from the file's bytes); a little more is allowed here, so a
      // slightly-too-big photo still reaches that check and gets our own message instead of an error.
      bodySizeLimit: "4mb",
    },
    // Turns on forbidden() and app/forbidden.tsx: the designed 403 page for a logged-in user who may
    // not open a page or send a form (lib/middleware/auth.ts, allowOnly). Experimental in Next.js 16.
    authInterrupts: true,
  },
};

export default nextConfig;
