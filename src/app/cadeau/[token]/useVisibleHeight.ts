"use client";

import { useEffect } from "react";

/**
 * Phones open the keyboard over the page instead of shrinking it. While it is open, expose the part of the
 * screen that is really visible (--vv-top, --vv-height) and flag it, so the chat fits above the keyboard.
 * iPhones may report the closing late, or not at all when the app comes back from the background: measure again then.
 */
export function useVisibleHeight() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    let timers: number[] = [];
    const clear = () => {
      root.removeAttribute("data-keyboard");
      root.style.removeProperty("--vv-top");
      root.style.removeProperty("--vv-height");
    };
    const update = () => {
      const zoomed = Math.abs(vv.scale - 1) > 0.01;
      if (zoomed || root.clientHeight - vv.height < 120) {
        // An iPhone can leave the page shifted once the keyboard is gone. This screen never scrolls: put it back.
        if (!zoomed && window.scrollY !== 0) window.scrollTo(0, 0);
        return clear();
      }
      root.setAttribute("data-keyboard", "");
      root.style.setProperty("--vv-top", `${vv.offsetTop}px`);
      root.style.setProperty("--vv-height", `${vv.height}px`);
    };
    const settle = () => {
      timers.forEach(window.clearTimeout);
      timers = [100, 400, 900].map((delay) => window.setTimeout(update, delay)); // the keyboard slides for a while
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    document.addEventListener("focusout", settle);
    document.addEventListener("visibilitychange", settle);
    window.addEventListener("pageshow", settle);
    window.addEventListener("resize", settle);
    return () => {
      timers.forEach(window.clearTimeout);
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      document.removeEventListener("focusout", settle);
      document.removeEventListener("visibilitychange", settle);
      window.removeEventListener("pageshow", settle);
      window.removeEventListener("resize", settle);
      clear();
    };
  }, []);
}
