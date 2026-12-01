"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CrossIcon } from "./icons";

// Shared UI: a one-time message under the header (e.g. "You are logged out."), from the flash cookie
// (lib/flash.ts). As soon as it appears it asks the server to clear the cookie (clearAction), so a
// refresh no longer shows it; it stays visible on this page until it is closed (the × button) or you
// go to another page. role="status" lets screen readers read it out. Our colors only (tokens).
// A Client Component because it clears the cookie and closes in the browser.

type Props = {
  message?: string;
  clearAction: () => Promise<void>;
};

export default function FlashMessage({ message, clearAction }: Props) {
  const pathname = usePathname();
  const [shown, setShown] = useState(message ? { text: message, path: pathname } : null);
  // A NEW message from the server replaces the old one; the server forgetting it (message becomes
  // undefined after the cookie is cleared) must not hide it (React: adjusting state on a prop change)
  const [lastMessage, setLastMessage] = useState(message);
  if (message !== lastMessage) {
    setLastMessage(message);
    if (message) setShown({ text: message, path: pathname });
  }

  useEffect(() => {
    if (message) void clearAction();
  }, [message, clearAction]);

  if (!shown || shown.path !== pathname) return null;
  return (
    <div className="border-b border-border bg-primary-soft">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <p role="status" className="text-sm font-medium text-primary-hover">
          {shown.text}
        </p>
        <button
          type="button"
          onClick={() => setShown(null)}
          aria-label="Close the message"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-primary-hover transition-colors hover:bg-surface/60"
        >
          <CrossIcon size={16} />
        </button>
      </div>
    </div>
  );
}
