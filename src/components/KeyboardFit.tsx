"use client";

import { useVisibleHeight } from "./useVisibleHeight";

/** Keeps a page's scrolling part above the phone's keyboard. Draws nothing. */
export function KeyboardFit() {
  useVisibleHeight();
  return null;
}
