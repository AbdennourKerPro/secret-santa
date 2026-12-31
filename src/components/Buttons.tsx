import Link from "next/link";

const VARIANTS = {
  /** The one thing to do next. At most one per screen or panel. */
  primary: "bg-rouge text-white hover:bg-rouge-profond",
  secondary: "bg-white text-encre ring-1 ring-inset ring-encre/15 hover:bg-encre/[0.04]",
  /** Side actions: recognisable as a button, without competing with the others. */
  quiet: "bg-encre/[0.04] text-encre-douce hover:bg-encre/[0.09] hover:text-encre",
  /** Erases something for good. */
  danger: "bg-white text-rouge-profond ring-1 ring-inset ring-rouge/45 hover:bg-rouge/[0.06]",
} as const;
const SIZES = { md: "min-h-12 px-6 py-2.5 text-base", sm: "min-h-10 px-4 py-2 text-sm" } as const;

export type ButtonLook = { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES; className?: string };

/** Every button of the site, whether it is a link, a submit or a plain button. */
export function buttonClass({ variant = "primary", size = "md", className = "" }: ButtonLook = {}) {
  return `inline-flex items-center justify-center gap-2 rounded-full text-center font-semibold leading-tight transition-colors disabled:cursor-wait disabled:opacity-60 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;
}

export function ButtonLink({ href, children, ...look }: ButtonLook & { href: string; children: React.ReactNode }) {
  return <Link href={href} className={buttonClass(look)}>{children}</Link>;
}

export function SubmitButton({ children, pending, ...look }: ButtonLook & { children: React.ReactNode; pending?: boolean }) {
  return <button type="submit" disabled={pending} className={buttonClass(look)}>{pending ? "Un instant…" : children}</button>;
}
