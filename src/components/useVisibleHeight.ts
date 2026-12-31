"use client";

import { useEffect } from "react";

const KEYBOARD_MIN = 120; // anything smaller is a browser bar, not a keyboard
const IPHONE_KEYBOARD = { upright: 420, sideways: 296 }; // measured on the largest iPhone, bar included

const typing = () => document.activeElement?.matches("input, textarea") ?? false;
const onIPhone = () => "standalone" in navigator && Math.min(screen.width, screen.height) < 500;

/**
 * Phones open the keyboard over the page instead of shrinking it. While it is open, expose the part of the
 * screen that is really visible (--vv-top, --vv-height) and flag it, so the page fits above the keyboard.
 *
 * iPhones cannot be trusted on that measure:
 * - they may report the closing late, or not at all when the app comes back from the background: measure again then;
 * - turned while the keyboard closes, they keep announcing the old height. Without a field being typed in, there is
 *   no keyboard, whatever the measure says;
 * - from then on they only count the thin bar above the keyboard, until the app is restarted. A keyboard that small
 *   does not exist: use a cautious height instead, or the field stays hidden behind it.
 */
export function useVisibleHeight() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    let timers: number[] = [];
    let shown = 0;
    const clear = () => {
      shown = 0;
      root.removeAttribute("data-keyboard");
      root.style.removeProperty("--vv-top");
      root.style.removeProperty("--vv-height");
    };
    const show = (top: number, height: number) => {
      root.setAttribute("data-keyboard", "");
      root.style.setProperty("--vv-top", `${top}px`);
      root.style.setProperty("--vv-height", `${height}px`);
      // The page has just shrunk: bring the field being typed in back into its scrolling part. Only when the height
      // changes, so scrolling by hand afterwards is left alone.
      if (Math.abs(height - shown) < 2) return;
      shown = height;
      requestAnimationFrame(() => {
        const field = document.activeElement;
        if (field?.closest("[data-scroll]")) field.scrollIntoView({ block: "nearest" });
      });
    };
    const update = () => {
      if (Math.abs(vv.scale - 1) > 0.01) return clear(); // zoomed in by hand
      const { clientWidth, clientHeight } = root;
      const hidden = clientHeight - vv.height;
      if (typing() && hidden >= KEYBOARD_MIN) return show(vv.offsetTop, vv.height);
      // An iPhone can leave the page shifted once the keyboard is gone. This screen never scrolls: put it back.
      if (window.scrollY !== 0) window.scrollTo(0, 0);
      if (typing() && hidden > 30 && onIPhone()) return show(0, Math.max(60, clientHeight - (clientWidth > clientHeight ? IPHONE_KEYBOARD.sideways : IPHONE_KEYBOARD.upright)));
      clear();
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
