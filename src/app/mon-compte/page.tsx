import { ChevronRight, LogOut } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Frame, PageTitle, surfaceClass } from "@/components/Frame";
import { currentAccount } from "@/lib/account/session";
import { pushKeys } from "@/lib/push";
import { logout } from "../compte/actions";
import { NotificationPanel } from "../mes-secret-santa/NotificationPanel";
import { RecoveryForm } from "../mes-secret-santa/RecoveryForm";
import { SavedList } from "../mes-secret-santa/SavedList";

export const metadata = { title: "Mon compte", robots: { index: false } };

export default function AccountPage() {
  return (
    <Frame>
      <main className="mx-auto w-full max-w-[640px] flex-1 px-5 pb-8 pt-3">
        <PageTitle>Mon compte</PageTitle>
        <Suspense fallback={<p className="mt-8 text-encre-douce">Chargement…</p>}><Settings /></Suspense>
      </main>
    </Frame>
  );
}

const row = "flex min-h-14 items-center justify-between gap-4 px-5 text-encre transition-colors hover:bg-encre/[0.03]";

async function Settings() {
  const owner = await currentAccount();
  if (!owner) redirect("/connexion");
  return (
    <div className="mt-1 grid gap-4">
      <p className="mb-1 break-words text-encre-douce">Connecté avec {owner.email}</p>

      <NotificationPanel ownerId={owner.id} publicKey={(await pushKeys()).publicKey} />

      <details className={`group ${surfaceClass}`}>
        <summary className={`${row} cursor-pointer list-none rounded-[28px] [&::-webkit-details-marker]:hidden`}>
          Événement créé sans compte
          <ChevronRight size={18} className="shrink-0 text-ambre transition-transform group-open:rotate-90" aria-hidden="true" />
        </summary>
        <div className="px-5 pb-6 pt-1"><SavedList /><RecoveryForm bare /></div>
      </details>

      <nav aria-label="Compte" className={`overflow-hidden ${surfaceClass}`}>
        <ul className="divide-y divide-encre/10">
          <li><form action={logout}><button className={`${row} w-full text-left`}>Se déconnecter<LogOut size={18} className="shrink-0 text-ambre" aria-hidden="true" /></button></form></li>
          <li><Link href="/confidentialite" className={row}>Confidentialité<ChevronRight size={18} className="shrink-0 text-ambre" aria-hidden="true" /></Link></li>
          <li><Link href="/compte/supprimer" className={`${row} text-rouge-profond`}>Supprimer mon compte<ChevronRight size={18} className="shrink-0" aria-hidden="true" /></Link></li>
        </ul>
      </nav>
    </div>
  );
}
