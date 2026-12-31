import { Suspense } from "react";
import { ButtonLink } from "@/components/Buttons";
import { Notice } from "@/components/Field";
import { Frame, PageTitle } from "@/components/Frame";
import { accountsEnabled } from "@/lib/account/config";
import { currentAccount } from "@/lib/account/session";
import { pushKeys } from "@/lib/push";
import { AccountEvents } from "./AccountEvents";
import { NotificationPanel } from "./NotificationPanel";
import { RecoveryForm } from "./RecoveryForm";
import { SavedList } from "./SavedList";

export const metadata = { title: "Mes Secret Santa", robots: { index: false } };

type Search = Promise<{ supprime?: string | string[] }>;

export default function MySantas({ searchParams }: { searchParams: Search }) {
  return (
    <Frame>
      <main className="mx-auto w-full max-w-[640px] flex-1 px-5 pb-16 pt-6">
        <PageTitle>Mes Secret Santa</PageTitle>
        <div className="mt-8">
          <Suspense fallback={null}><Deleted searchParams={searchParams} /></Suspense>
          <Suspense fallback={<p className="text-encre-douce">Chargement…</p>}><Events /></Suspense>
        </div>
      </main>
    </Frame>
  );
}

async function Deleted({ searchParams }: { searchParams: Search }) {
  return (await searchParams).supprime === "1" ? <div className="mb-6"><Notice kind="ok">L’événement est supprimé.</Notice></div> : null;
}

async function Events() {
  const owner = await currentAccount();
  const links = <><SavedList /><RecoveryForm /></>;
  if (!owner) return <>
    {accountsEnabled() && <div className="mb-10 grid gap-3 sm:flex">
      <ButtonLink href="/connexion">Se connecter</ButtonLink>
      <ButtonLink href="/compte/inscription" variant="secondary">Créer un compte</ButtonLink>
    </div>}
    {links}
  </>;
  return <>
    <NotificationPanel compact ownerId={owner.id} publicKey={(await pushKeys()).publicKey} />
    <AccountEvents owner={owner} />
  </>;
}
