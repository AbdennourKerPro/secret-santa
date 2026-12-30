import Link from "next/link";
import { AccountPanel, accountLinkClass } from "./AccountPanel";
import { LoginForm } from "./Forms";

/** The sign-in screen: it is both the home page and /connexion. */
export function LoginPanel({ next }: { next: string }) {
  return (
    <AccountPanel title="Secret Santa" globe>
      <LoginForm next={next} />
      <p className="mt-7 text-center text-or-pale/85">
        Première visite ? <Link href="/compte/activation" className={`${accountLinkClass} font-semibold`}>Activer mon compte</Link>
      </p>
      <nav aria-label="Autres accès" className="mt-6 flex flex-wrap justify-center gap-x-4 border-t border-or-pale/15 pt-3 text-[0.8125rem] sm:gap-x-6 sm:text-sm">
        <Link href="/compte/inscription" className="py-2 text-or-pale/75 hover:text-neige">Créer un Secret Santa</Link>
        <Link href="/mes-secret-santa" className="py-2 text-or-pale/75 hover:text-neige">Ancien accès organisateur</Link>
      </nav>
    </AccountPanel>
  );
}

/** Shown while the session is being checked: same header, so nothing jumps when the form arrives. */
export function LoginFallback() {
  return <AccountPanel title="Secret Santa" globe><div className="h-[23.5rem]" role="status"><span className="sr-only">Chargement…</span></div></AccountPanel>;
}
