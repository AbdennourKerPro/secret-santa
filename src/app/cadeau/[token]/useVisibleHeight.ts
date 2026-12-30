"use client";

import { useEffect } from "react";

/**
 * Phones open the keyboard over the page instead of shrinking it. While it is open, expose the part of the
 * screen that is really visible (--vv-top, --vv-height) and flag it, so the chat fits above the keyboard.
 */
export function useVisibleHeight() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    const clear = () => {
      root.removeAttribute("data-keyboard");
      root.style.removeProperty("--vv-top");
      root.style.removeProperty("--vv-height");
    };
    const update = () => {
      const zoomed = Math.abs(vv.scale - 1) > 0.01;
      if (zoomed || root.clientHeight - vv.height < 120) return clear();
      root.setAttribute("data-keyboard", "");
      root.style.setProperty("--vv-top", `${vv.offsetTop}px`);
      root.style.setProperty("--vv-height", `${vv.height}px`);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      clear();
    };
  }, []);
}
