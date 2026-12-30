import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { PillLink } from "@/components/Buttons";
import { Frame, PageTitle } from "@/components/Frame";
import { MascotIcon } from "@/components/mascots/Mascots";
import { SavedList } from "./SavedList";
import { RecoveryForm } from "./RecoveryForm";
import { accountsEnabled } from "@/lib/account/config";
import { currentAccount } from "@/lib/account/session";
import { accountLinkClass } from "../compte/AccountPanel";
import { pushKeys } from "@/lib/push";
import { AccountEvents } from "./AccountEvents";
import { NotificationPanel } from "./NotificationPanel";

export const metadata = { title: "Mes Secret Santa", robots: { index: false } };

export default function MySantas() {
  return (
    <Frame>
      <main className="mx-auto w-full max-w-[640px] flex-1 px-5 pb-12">
        <PageTitle kicker="Ta hotte">Mes Secret Santa</PageTitle>
        <div className="mt-8">
          <Suspense fallback={<p className="text-or-pale/80">Chargement…</p>}><Events /></Suspense>
        </div>
        <div className="mt-10 flex justify-center">
          <PillLink href="/nouveau"><Plus size={20} aria-hidden="true" />Nouveau Secret Santa</PillLink>
        </div>
        <div className="mt-10 flex items-end justify-center gap-2 border-b border-or-pale/20 pb-1" aria-hidden="true">
          <MascotIcon kind="reindeer" size={110} />
          <MascotIcon kind="santa" size={130} />
          <MascotIcon kind="elf" size={100} />
        </div>
      </main>
    </Frame>
  );
}

async function Events() {
  const owner = await currentAccount();
  if (!accountsEnabled()) return <><SavedList /><RecoveryForm /></>;
  return <>
    {owner ? <AccountEvents owner={owner} /> : <PillLink href="/connexion">Me connecter</PillLink>}
    {owner && <NotificationPanel ownerId={owner.id} publicKey={(await pushKeys()).publicKey} />}
    <details className="mt-8">
      <summary className="cursor-pointer text-sm text-or-pale/90">Accès organisateur par lien</summary>
      <div className="mt-3"><SavedList /><RecoveryForm /></div>
    </details>
    {!owner && <Link href="/compte/activation" className={`${accountLinkClass} mt-5 inline-block text-sm`}>Activer mon compte</Link>}
  </>;
}
