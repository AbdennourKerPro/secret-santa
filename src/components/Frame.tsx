import Link from "next/link";
import { KeyboardFit } from "./KeyboardFit";
import { WindowElf } from "./mascots/Mascots";
import { SleighSky } from "./scenes/SleighSky";

// The sky: icy at the top, white by the time the content starts. Fixed lengths, so a long page does not stretch it.
const SKY = "bg-[linear-gradient(180deg,var(--ciel)_0,#eef4f9_14rem,var(--fond)_30rem)]";
const CARD = "relative flex flex-1 flex-col";

export function HomeLink() {
  return (
    <Link
      href="/"
      aria-label="Accueil"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
    >
      {/* Smaller sideways, where the header is too low for the hat. */}
      <span className="h-11 w-11 rounded-full bg-white shadow-[0_1px_2px_rgba(31,36,51,0.06),0_6px_16px_-8px_rgba(31,36,51,0.25)] short:h-8 short:w-8">
        <WindowElf className="block h-full w-full" />
      </span>
    </Link>
  );
}

/**
 * Frame shared by every page. It fills the screen and never moves: the header stays at the top, the participant's menu
 * at the bottom, and only what lies between them scrolls, when it does not fit.
 */
export function Frame({ children, home = true }: { children: React.ReactNode; home?: boolean }) {
  return (
    <div data-screen data-page className="fixed inset-x-0 bottom-0 top-[var(--vv-top,0px)] flex h-[var(--vv-height,auto)] flex-col bg-fond text-encre-douce">
      <KeyboardFit />
      <div className={`${CARD} min-h-0 overflow-clip pt-[env(safe-area-inset-top)] ${SKY}`}>
        <SleighSky />
        {home && (
          <header data-page-header className="relative z-10 flex h-[4.75rem] shrink-0 items-center gap-5 px-4 sm:px-7 short:h-[3.25rem]">
            <HomeLink />
            <span className="font-serif text-[1.375rem] font-medium italic text-rouge" aria-hidden="true">Secret Santa</span>
          </header>
        )}
        <div data-scroll className="relative z-10 min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain">
          <div className="flex min-h-full flex-col">{children}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * Same look for a conversation, which decides itself what scrolls between its header and its message field.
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
      <h1 className="text-balance break-words text-[1.75rem] leading-[1.15] text-encre sm:text-[2.25rem]">{children}</h1>
      {lead && <p className="mt-2 max-w-prose text-encre-douce">{lead}</p>}
    </div>
  );
}

/** A sheet of white paper lying on the snow. */
export const surfaceClass = "rounded-[28px] bg-white shadow-[0_1px_2px_rgba(31,36,51,0.05),0_18px_40px_-26px_rgba(31,36,51,0.3)]";
export const panelClass = `${surfaceClass} p-5`;
