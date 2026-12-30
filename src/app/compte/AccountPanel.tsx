import { Frame } from "@/components/Frame";
import { SnowGlobe } from "@/components/SnowGlobe";

export const accountLinkClass = "text-or-pale underline underline-offset-4 hover:text-neige focus-visible:outline focus-visible:outline-2 focus-visible:outline-or";

/** Centered column shared by the sign-in and account pages. */
export function AccountPanel({ title, globe = false, children }: { title: string; globe?: boolean; children?: React.ReactNode }) {
  return (
    <Frame home={!globe}>
      <main className={`mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center px-6 pb-10 ${globe ? "-mt-10" : ""}`}>
        {globe && <SnowGlobe className="mx-auto w-40 sm:w-48 [@media(max-height:740px)]:w-28" />}
        <h1 className="mb-6 text-balance text-center font-display text-[2.75rem] font-extralight uppercase leading-none tracking-[-0.025em] text-or-pale sm:text-[3.25rem]">{title}</h1>
        {children}
      </main>
    </Frame>
  );
}
