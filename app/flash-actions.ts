"use server";

import { clearFlash } from "@/lib/flash";

// Server Action: the one-time message (lib/flash.ts) has been shown — forget it, so a refresh doesn't
// show it again. Called by the FlashMessage view as soon as it appears.
export async function clearFlashAction(): Promise<void> {
  await clearFlash();
}
