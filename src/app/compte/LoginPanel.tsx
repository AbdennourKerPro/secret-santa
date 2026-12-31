import { ButtonLink } from "@/components/Buttons";
import { AccountPanel, OtherWay } from "./AccountPanel";
import { LoginForm } from "./Forms";

/** The sign-in screen: it is both the home page and /connexion. */
export function LoginPanel({ next }: { next: string }) {
  return (
    <AccountPanel title="Connexion" globe>
      <LoginForm next={next} />
      <OtherWay question="Pas encore de compte ?">
        <ButtonLink href="/compte/inscription" variant="secondary">Créer un compte</ButtonLink>
      </OtherWay>
    </AccountPanel>
  );
}

/** Shown while the session is being checked: same header, so nothing jumps when the form arrives. */
export function LoginFallback() {
  return <AccountPanel title="Connexion" globe><div className="h-[27rem]" role="status"><span className="sr-only">Chargement…</span></div></AccountPanel>;
}
