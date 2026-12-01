// The login cookie for the PAGES (ddd.md, "Login and token"): the token from lib/auth/token.ts,
// kept in a cookie the browser sends with every page request. Server-only (next/headers).
//   httpOnly   page JavaScript can't read it (a script injected into a page can't steal it)
//   SameSite=Lax  not sent with forms posted from other sites (CSRF), but sent when following a link
//   Secure     in production only (https); `npm run dev` runs on http://localhost
//   path /, max age 1 day — the same lifetime as the token inside it
// The API doesn't use this cookie: it reads "Authorization: Bearer <token>".

import { cookies } from "next/headers";
import { cache } from "react";
import * as UserModel from "@/lib/models/user";
import { TOKEN_COOKIE, TOKEN_LIFETIME_SECONDS, verifyToken } from "./token";

// Stores the token after a successful login. Only in a Server Action or a Route Handler.
export async function setLoginCookie(token: string): Promise<void> {
  (await cookies()).set(TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TOKEN_LIFETIME_SECONDS,
  });
}

// Log out: the browser forgets the cookie. (A JWT can't be cancelled before it expires: a copy of
// the token kept elsewhere stays valid until then — ddd.md, question 42.)
export async function clearLoginCookie(): Promise<void> {
  (await cookies()).delete(TOKEN_COOKIE);
}

// "Who holds this card?" — written once, for the API middleware (lib/middleware/auth.ts) and the
// pages: the account for a token, or null for a broken or expired token or a user who was deleted.
// The role comes from the DATABASE, not from the token (ddd.md, question 43).
export async function accountForToken(token: string | undefined): Promise<UserModel.Account | null> {
  if (!token) return null;
  const claims = await verifyToken(token);
  if (!claims) return null;
  return (await UserModel.getAccountById(claims.id)) ?? null;
}

// The logged-in user for this page request or Server Action, or null for a guest (no cookie, or a
// card that isn't valid any more). Without a cookie no query is made. cache() runs it once per
// request, however many components ask.
export const getCurrentUser = cache(async (): Promise<UserModel.Account | null> =>
  accountForToken((await cookies()).get(TOKEN_COOKIE)?.value),
);
