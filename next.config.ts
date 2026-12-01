import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Turns on forbidden() and app/forbidden.tsx: the designed 403 page for a logged-in user who may
    // not open a page or send a form (lib/middleware/auth.ts, allowOnly). Experimental in Next.js 16.
    authInterrupts: true,
  },
};

export default nextConfig;
