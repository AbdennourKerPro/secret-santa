import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { accountsEnabled } from "@/lib/account/config";
import { ButtonLink } from "@/components/Buttons";
import { AccountPanel, OtherWay } from "../AccountPanel";
import { RequestForm } from "../Forms";
import { LinkConfirmation } from "../LinkConfirmation";

export const metadata = { title: "Ton compte Secret Santa", robots: { index: false }, referrer: "no-referrer" };

const pages = {
  "mot-de-passe-oublie": { mode: "reset", title: "Mot de passe oublié", help: "Saisis ton adresse. Tu recevras un lien pour en choisir un nouveau." },
  "inscription": { mode: "create", title: "Créer un compte", help: "Tu recevras un lien pour choisir ton mot de passe. Si tu as été invité, utilise l’adresse qui a reçu l’invitation." },
} as const;

type Params = Promise<{ mode: string }>;

export default function RequestPage({ params }: { params: Params }) {
  return <Suspense fallback={<p className="p-8 text-or-pale/80">Chargement…</p>}><RequestContent params={params} /></Suspense>;
}

async function RequestContent({ params }: { params: Params }) {
  const { mode } = await params;
  if (!accountsEnabled()) notFound();
  if (mode === "activate" || mode === "reset") {
    return <AccountPanel title={mode === "reset" ? "Nouveau mot de passe" : "Choisis ton mot de passe"}>
      <LinkConfirmation purpose={mode} />
    </AccountPanel>;
  }
  if (mode === "activation") redirect("/compte/inscription"); // address given in earlier mails
  if (!Object.hasOwn(pages, mode)) notFound();
  const page = pages[mode as keyof typeof pages];
  return <AccountPanel title={page.title} lead={page.help}>
    <RequestForm mode={page.mode} />
    {page.mode === "create" ? (
      <OtherWay question="Déjà un compte ?">
        <ButtonLink href="/connexion" variant="secondary">Se connecter</ButtonLink>
        <ButtonLink href="/confidentialite" variant="quiet" size="sm" className="mt-4 justify-self-center">Ce que le site garde sur toi</ButtonLink>
      </OtherWay>
    ) : (
      <OtherWay question="Autres solutions">
        <ButtonLink href="/connexion" variant="secondary">Revenir à la connexion</ButtonLink>
        <ButtonLink href="/mes-secret-santa" variant="quiet" size="sm" className="justify-self-center">J’organisais avec un lien, sans compte</ButtonLink>
      </OtherWay>
    )}
  </AccountPanel>;
}
