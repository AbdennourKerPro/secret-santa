import { Frame } from "@/components/Frame";

/** Centered column shared by the sign-in and account pages. */
export function AccountPanel({ title, lead, children }: { title: string; lead?: string; children?: React.ReactNode }) {
  return (
    <Frame>
      <main className="mx-auto flex w-full max-w-[420px] flex-1 flex-col px-6 pb-12 pt-6 sm:justify-center sm:pt-0">
        <h1 className="text-balance text-[2rem] leading-[1.15] text-encre sm:text-[2.25rem]">{title}</h1>
        {lead && <p className="mt-3 text-encre-douce">{lead}</p>}
        <div className="mt-8">{children}</div>
      </main>
    </Frame>
  );
}

/** A second way forward, set apart from the form above it. */
export function OtherWay({ question, children }: { question: string; children: React.ReactNode }) {
  return (
    <div className="mt-10 grid gap-4">
      <p className="flex items-center gap-4 text-sm text-encre-douce before:h-px before:flex-1 before:bg-encre/10 after:h-px after:flex-1 after:bg-encre/10">{question}</p>
      {children}
    </div>
  );
}
