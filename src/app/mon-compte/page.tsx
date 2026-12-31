import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { buttonClass } from "@/components/Buttons";
import { Frame, PageTitle, panelClass } from "@/components/Frame";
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
      <main className="mx-auto w-full max-w-[640px] flex-1 px-5 pb-16 pt-6">
        <PageTitle>Mon compte</PageTitle>
        <Suspense fallback={<p className="mt-8 text-or-pale/80">Chargement…</p>}><Settings /></Suspense>
      </main>
    </Frame>
  );
}

const row = "flex min-h-14 items-center justify-between gap-4 px-5 text-neige transition-colors hover:bg-white/[0.06]";

async function Settings() {
  const owner = await currentAccount();
  if (!owner) redirect("/connexion");
  return (
    <div className="mt-8 grid gap-6">
      <section aria-label="Adresse du compte" className={`${panelClass} flex flex-wrap items-center justify-between gap-4`}>
        <div className="min-w-0">
          <p className="text-sm text-or-pale/75">Connecté avec</p>
          <p className="break-all font-semibold text-neige">{owner.email}</p>
        </div>
        <form action={logout}><button className={buttonClass({ variant: "secondary", size: "sm" })}>Se déconnecter</button></form>
      </section>

      <NotificationPanel ownerId={owner.id} publicKey={(await pushKeys()).publicKey} />

      <details className="group rounded-3xl bg-white/[0.06]">
        <summary className={`${row} cursor-pointer list-none rounded-3xl [&::-webkit-details-marker]:hidden`}>
          Retrouver un événement créé sans compte
          <ChevronRight size={18} className="shrink-0 text-or transition-transform group-open:rotate-90" aria-hidden="true" />
        </summary>
        <div className="px-5 pb-6 pt-1"><SavedList /><RecoveryForm bare /></div>
      </details>

      <nav aria-label="Vie privée" className="overflow-hidden rounded-3xl bg-white/[0.06]">
        <ul className="divide-y divide-or-pale/10">
          <li><Link href="/confidentialite" className={row}>Confidentialité<ChevronRight size={18} className="shrink-0 text-or" aria-hidden="true" /></Link></li>
          <li><Link href="/compte/supprimer" className={`${row} text-[#ffb3bd]`}>Supprimer mon compte<ChevronRight size={18} className="shrink-0" aria-hidden="true" /></Link></li>
        </ul>
      </nav>
    </div>
  );
}
