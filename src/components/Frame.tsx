import Link from "next/link";
import { Gift } from "lucide-react";
import { SleighSky } from "./scenes/SleighSky";

// The sky: icy at the top, white by the time the content starts. Fixed lengths, so a long page does not stretch it.
const SKY = "bg-[linear-gradient(180deg,var(--ciel)_0,#eef4f9_14rem,var(--fond)_30rem)]";
const CARD = "relative flex flex-1 flex-col";

export function HomeLink() {
  return (
    <Link
      href="/"
      aria-label="Accueil"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-rouge shadow-[0_1px_2px_rgba(31,36,51,0.06),0_6px_16px_-8px_rgba(31,36,51,0.25)] transition-colors hover:bg-rouge/[0.06]"
    >
      <Gift size={22} strokeWidth={1.5} aria-hidden="true" />
    </Link>
  );
}

/** Dark frame shared by every page, with the gift button home and the sleigh crossing the sky. */
export function Frame({ children, home = true }: { children: React.ReactNode; glow?: "top" | "center"; home?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col bg-fond text-encre-douce">
      <div className={`${CARD} overflow-hidden pt-[env(safe-area-inset-top)] ${SKY}`}>
        <SleighSky />
        <header className="relative z-10 flex h-[4.75rem] shrink-0 items-center gap-3 px-4 sm:px-7">
          {home && <><HomeLink /><span className="font-serif text-[1.375rem] font-medium italic text-rouge" aria-hidden="true">Secret Santa</span></>}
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
    <div data-screen className="fixed inset-x-0 bottom-0 top-[var(--vv-top,0px)] flex h-[var(--vv-height,auto)] flex-col bg-fond pb-[calc(4.25rem+env(safe-area-inset-bottom))] text-encre-douce sm:pb-[6.25rem] short:px-0 short:pb-[calc(3rem+env(safe-area-inset-bottom))] short:pt-0">
      <div className={`${CARD} min-h-0 overflow-clip short:rounded-none short:border-0 pt-[env(safe-area-inset-top)] ${SKY}`}>{children}</div>
    </div>
  );
}

/** The page's heading, with at most one sentence to say what to do here. */
export function PageTitle({ children, lead }: { children: React.ReactNode; lead?: React.ReactNode }) {
  return (
    <div>
      <h1 className="text-balance break-words text-[2rem] leading-[1.15] text-encre sm:text-[2.5rem]">{children}</h1>
      {lead && <p className="mt-3 max-w-prose text-encre-douce">{lead}</p>}
    </div>
  );
}

/** Groups what belongs together. Plain sections do without it. */
/** A sheet of white paper lying on the snow. */
export const surfaceClass = "rounded-[28px] bg-white shadow-[0_1px_2px_rgba(31,36,51,0.05),0_18px_40px_-26px_rgba(31,36,51,0.3)]";
export const panelClass = `${surfaceClass} p-6`;
