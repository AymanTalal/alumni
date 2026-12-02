import type { Metadata } from "next";
import * as AuthController from "@/lib/controllers/AuthController";
import { readFlash } from "@/lib/flash";
import { menuFor } from "@/lib/navigation";
import FlashMessage from "@/lib/views/ui/FlashMessage";
import { clearFlashAction } from "./flash-actions";
import { Geist, Geist_Mono } from "next/font/google";
import SiteFooter from "@/lib/views/ui/SiteFooter";
import SiteHeader from "@/lib/views/ui/SiteHeader";
import { logoutAction } from "./login/actions";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// The name and promise come from BRAND.md. A page can set its own title (e.g. "Job postings"),
// which the template turns into "Job postings · IU Alumni"; pages without one show "IU Alumni".
export const metadata: Metadata = {
  title: { default: "IU Alumni", template: "%s · IU Alumni" },
  description:
    "Every IU graduate, one step away. The alumni platform of Istanbul University for its graduates, students and staff.",
  applicationName: "IU Alumni",
};

// The header shows who is logged in, read on the server from the login cookie (the role from the
// database). Reading the cookie makes every page render on request (none are prerendered at build
// time); without a cookie, no database query is made.
export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await AuthController.currentUser();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      {/* Colors, fonts and the page background come from the theme tokens in ./globals.css */}
      <body className="min-h-full flex flex-col">
        {/* The menus: one list (lib/navigation.ts), filtered for this viewer by lib/auth/permissions.ts */}
        <SiteHeader items={menuFor(user, "header")} userName={user?.name} userPhotoUrl={user?.photoUrl} logoutAction={logoutAction} />
        {/* A one-time message (e.g. after logging out): shown once, then forgotten (lib/flash.ts) */}
        <FlashMessage message={await readFlash()} clearAction={clearFlashAction} />
        {children}
        <SiteFooter items={menuFor(user, "footer")} logoutAction={logoutAction} />
      </body>
    </html>
  );
}
