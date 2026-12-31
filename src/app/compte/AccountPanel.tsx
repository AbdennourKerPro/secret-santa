import { Frame } from "@/components/Frame";
import { SnowGlobe } from "@/components/SnowGlobe";

/** Centered column shared by the sign-in and account pages. */
export function AccountPanel({ title, lead, globe = false, children }: { title: string; lead?: string; globe?: boolean; children?: React.ReactNode }) {
  return (
    <Frame home={!globe}>
      <main className={`mx-auto flex w-full max-w-[420px] flex-1 flex-col px-6 pb-12 sm:justify-center ${globe ? "-mt-8" : "pt-6"}`}>
        {globe && (
          <div className="mb-8 flex flex-col items-center [@media(max-height:700px)]:mb-5">
            <SnowGlobe className="w-32 sm:w-40 [@media(max-height:700px)]:w-20" />
            <p className="mt-1 font-display text-3xl uppercase tracking-wide text-or-pale">Secret Santa</p>
          </div>
        )}
        <h1 className="text-balance text-[1.75rem] leading-tight text-neige sm:text-[2rem]">{title}</h1>
        {lead && <p className="mt-3 text-or-pale/85">{lead}</p>}
        <div className="mt-6">{children}</div>
      </main>
    </Frame>
  );
}

/** A second way forward, set apart from the form above it. */
export function OtherWay({ question, children }: { question: string; children: React.ReactNode }) {
  return (
    <div className="mt-8 grid gap-4">
      <p className="flex items-center gap-4 text-sm text-or-pale/75 before:h-px before:flex-1 before:bg-or-pale/20 after:h-px after:flex-1 after:bg-or-pale/20">{question}</p>
      {children}
    </div>
  );
}
