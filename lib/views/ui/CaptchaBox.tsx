"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";

// Shared UI: the Cloudflare Turnstile box ("the browser shows the box, the server decides"). Put it
// inside a <form>: when the visitor passes, Turnstile writes its one-use token into a hidden field
// named "captchaToken", which is sent with the form; the Server Action then asks the captcha service
// (lib/services/captchaService.ts) whether it is real. The site key is NEXT_PUBLIC_TURNSTILE_SITE_KEY
// (public by design; inlined at build time). Without it nothing is shown (the server skips the check
// when its secret key isn't set either).
//
// The script (next/script) loads once per visit, also across page changes; the box is rendered
// explicitly into this element and removed when the form goes away. `resetSignal`: pass the form's
// state — after every answer from the server the box is reset, because a token works only once.

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type Turnstile = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

export default function CaptchaBox({ resetSignal }: { resetSignal?: unknown }) {
  const container = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);

  // Render the box once the script is there (now, or when it finishes loading)
  const renderBox = () => {
    if (!SITE_KEY || !container.current || widgetId.current || !window.turnstile) return;
    widgetId.current = window.turnstile.render(container.current, {
      sitekey: SITE_KEY,
      "response-field-name": "captchaToken",
      theme: "light",
    });
  };

  useEffect(() => {
    renderBox();
    return () => {
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, []);

  // A new answer from the server: the old token is used up, so ask for a fresh one
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current);
  }, [resetSignal]);

  if (!SITE_KEY) return null;
  return (
    <>
      <Script src={SCRIPT_URL} strategy="afterInteractive" onReady={renderBox} />
      {/* min-h: the box's own height, so the form doesn't jump when it appears */}
      <div ref={container} className="min-h-[65px]" />
    </>
  );
}
