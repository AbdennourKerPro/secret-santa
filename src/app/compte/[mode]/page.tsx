import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { accountsEnabled } from "@/lib/account/config";
import { AccountPanel, accountLinkClass } from "../AccountPanel";
import { RequestForm } from "../Forms";
import { LinkConfirmation } from "../LinkConfirmation";

export const metadata = { title: "Ton compte Secret Santa", robots: { index: false }, referrer: "no-referrer" };

const pages = {
  "activation": { mode: "activate", title: "Activer mon compte", help: "Utilise l’adresse à laquelle ton invitation a été envoyée." },
  "mot-de-passe-oublie": { mode: "reset", title: "Mot de passe oublié", help: "Saisis l’adresse utilisée pour te connecter." },
  "inscription": { mode: "create", title: "Créer mon compte", help: "Tu recevras un lien pour définir ton mot de passe avant de créer ton Secret Santa." },
} as const;

type Params = Promise<{ mode: string }>;

export default function RequestPage({ params }: { params: Params }) {
  return <Suspense fallback={<p className="p-8 text-or-pale/80">Chargement…</p>}><RequestContent params={params} /></Suspense>;
}

async function RequestContent({ params }: { params: Params }) {
  const { mode } = await params;
  if (!accountsEnabled()) notFound();
  if (mode === "activate" || mode === "reset") {
    return <AccountPanel title={mode === "reset" ? "Nouveau mot de passe" : "Définir mon mot de passe"}>
      <LinkConfirmation purpose={mode} />
    </AccountPanel>;
  }
  if (!Object.hasOwn(pages, mode)) notFound();
  const page = pages[mode as keyof typeof pages];
  return <AccountPanel title={page.title}>
    <p className="mb-6 text-balance text-center text-or-pale/90">{page.help}</p>
    <RequestForm mode={page.mode} />
    <Link href="/connexion" className={`${accountLinkClass} mt-6 self-center`}>Revenir à la connexion</Link>
  </AccountPanel>;
}
