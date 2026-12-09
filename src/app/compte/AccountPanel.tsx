import Link from "next/link";
import { Frame } from "@/components/Frame";

export const accountLinkClass = "text-or-pale underline underline-offset-4 hover:text-neige focus-visible:outline focus-visible:outline-2 focus-visible:outline-or";

export function AccountPanel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Frame>
      <main className="mx-auto w-full max-w-[470px] flex-1 px-5 pb-12 sm:px-8">
        <h1 className="mb-7 text-balance font-display text-[clamp(2.4rem,8vw,3.8rem)] font-extralight uppercase leading-none tracking-[-0.025em] text-or-pale">{title}</h1>
        {children}
      </main>
    </Frame>
  );
}

export function LoginLinks() {
  return <nav aria-label="Accès au compte" className="mt-6 grid gap-3 text-sm sm:grid-cols-2 sm:gap-2">
    <Link href="/compte/activation" className={accountLinkClass}>Activer mon compte</Link>
    <Link href="/compte/mot-de-passe-oublie" className={`${accountLinkClass} sm:justify-self-end`}>Mot de passe oublié</Link>
    <Link href="/compte/inscription" className={`${accountLinkClass} mt-2 sm:col-span-2`}>Créer un Secret Santa</Link>
    <Link href="/mes-secret-santa" className={`${accountLinkClass} sm:col-span-2`}>Retrouver un ancien accès organisateur</Link>
  </nav>;
}
