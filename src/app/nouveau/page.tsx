import { Suspense } from "react";
import { redirect } from "next/navigation";
import { accountHomeEnabled } from "@/lib/account/config";
import { currentAccount } from "@/lib/account/session";
import { Frame, PageTitle } from "@/components/Frame";
import { ElfWorkshop } from "@/components/scenes/ElfWorkshop";
import { CreateForm } from "./CreateForm";

export const metadata = { title: "Organiser un Secret Santa" };

export default function NewSanta() {
  return (
    <Frame>
      <main className="mx-auto grid w-full max-w-5xl flex-1 gap-8 px-5 pb-16 pt-6 sm:px-8 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
        <div className="lg:sticky lg:top-10 lg:self-start">
          <PageTitle lead="Commence par l’essentiel. Tu ajouteras les participants juste après.">Organiser un Secret Santa</PageTitle>
          <ElfWorkshop className="mt-10 hidden w-full max-w-[420px] lg:block" />
        </div>
        <Suspense fallback={<p className="text-encre-douce">Chargement…</p>}><OrganizerForm /></Suspense>
      </main>
    </Frame>
  );
}

async function OrganizerForm() {
  const owner = await currentAccount();
  if (accountHomeEnabled() && !owner) redirect("/compte/inscription");
  return <CreateForm verifiedEmail={owner?.email} />;
}
