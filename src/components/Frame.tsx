import Link from "next/link";
import { Gift } from "lucide-react";
import { SleighSky } from "./scenes/SleighSky";

const GLOWS = {
  center: "bg-[radial-gradient(ellipse_at_50%_58%,#d0213f_0%,#7a0e20_32%,#2a060c_68%,#1c0408_100%)]",
  top: "bg-[radial-gradient(ellipse_at_50%_0%,#9b1530_0%,#4a0912_45%,#1c0408_100%)]",
} as const;

// Edge to edge on phones, a rounded card from the "sm" breakpoint up.
const CARD = "relative flex flex-1 flex-col sm:rounded-[28px] sm:border sm:border-or-pale/25";

export function HomeLink() {
  return (
    <Link
      href="/"
      aria-label="Accueil"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-or transition-colors hover:bg-white/[0.13]"
    >
      <Gift size={22} strokeWidth={1.5} aria-hidden="true" />
    </Link>
  );
}

/** Dark frame shared by every page, with the gift button home and the sleigh crossing the sky. */
export function Frame({ children, glow = "top", home = true }: { children: React.ReactNode; glow?: keyof typeof GLOWS; home?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col bg-nuit text-or-pale sm:p-6">
      <div className={`${CARD} overflow-hidden pt-[env(safe-area-inset-top)] ${GLOWS[glow]}`}>
        <SleighSky />
        <header className="relative z-10 flex h-[4.75rem] shrink-0 items-center gap-3 px-4 sm:px-7">
          {home && <><HomeLink /><span className="font-display text-xl uppercase tracking-wide text-or-pale" aria-hidden="true">Secret Santa</span></>}
        </header>
        <div className="relative z-10 flex flex-1 flex-col">{children}</div>
      </div>
    </div>
  );
}

/**
 * Same look, but locked to the visible screen: its content scrolls inside, the page does not.
 * It hangs from the bottom edge exactly like the menu (bottom: 0, same safe area) instead of using 100dvh: on iPhone
 * the two can disagree once the keyboard has closed, which slid the message field under the menu.
 * overflow-clip, unlike overflow-hidden, cannot be scrolled by the browser when a field gets the focus.
 */
export function ScreenFrame({ children }: { children: React.ReactNode }) {
  return (
    <div data-screen className="fixed inset-x-0 bottom-0 top-[var(--vv-top,0px)] flex h-[var(--vv-height,auto)] flex-col bg-nuit pb-[calc(4.25rem+env(safe-area-inset-bottom))] text-or-pale sm:px-6 sm:pb-[6.25rem] sm:pt-6 short:px-0 short:pb-[calc(3rem+env(safe-area-inset-bottom))] short:pt-0">
      <div className={`${CARD} min-h-0 overflow-clip short:rounded-none short:border-0 pt-[env(safe-area-inset-top)] ${GLOWS.top}`}>{children}</div>
    </div>
  );
}

/** The page's heading, with at most one sentence to say what to do here. */
export function PageTitle({ children, lead }: { children: React.ReactNode; lead?: React.ReactNode }) {
  return (
    <div>
      <h1 className="text-balance break-words text-[2rem] leading-[1.15] text-neige sm:text-[2.5rem]">{children}</h1>
      {lead && <p className="mt-3 max-w-prose text-or-pale/85">{lead}</p>}
    </div>
  );
}

/** Groups what belongs together. Plain sections do without it. */
export const panelClass = "rounded-3xl bg-white/[0.06] p-5 sm:p-6";
