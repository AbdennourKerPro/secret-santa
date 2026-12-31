"use client";

import { useSyncExternalStore } from "react";
import { Snow } from "./Snow";

const KEY = "santa-snow";
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

function read(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

/** Whether the snow falls on this device, and the switch that the site menu shows. */
export function useSnow() {
  const on = useSyncExternalStore(subscribe, read, () => true);
  const toggle = () => {
    try {
      localStorage.setItem(KEY, on ? "off" : "on");
    } catch {}
    listeners.forEach((l) => l());
  };
  return [on, toggle] as const;
}

export function SnowLayer() {
  const [on] = useSnow();
  return <Snow enabled={on} />;
}
