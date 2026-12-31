import { Suspense } from "react";
import { redirect } from "next/navigation";
import { accountsEnabled, accountHomeEnabled } from "@/lib/account/config";
import { currentAccount } from "@/lib/account/session";
import { Welcome } from "./Welcome";
import { List, Plus } from "lucide-react";
import { ButtonLink } from "@/components/Buttons";
import { Frame } from "@/components/Frame";
import { SnowGlobe } from "@/components/SnowGlobe";

export default function Home() {
  if (accountHomeEnabled()) return <Suspense fallback={<Frame glow="center" home={false}><div className="flex-1" /></Frame>}><AccountHome /></Suspense>;
  return <LegacyHome />;
}

async function AccountHome() {
  if (await currentAccount()) redirect("/mes-secret-santa");
  return <Welcome />;
}

function LegacyHome() {
  return (
    <Frame glow="center">
      <main className="relative flex flex-1 flex-col items-center px-4 pb-8">
        <h1
          className="pointer-events-none select-none text-center font-serif font-medium italic leading-[0.85] tracking-tight text-rouge [font-size:clamp(4.4rem,19vw,11rem)]"
        >
          Joyeux Noël
        </h1>

        <SnowGlobe className="float-slow relative z-10 -mt-[9vw] w-[min(88vw,430px)] drop-shadow-[0_28px_40px_rgba(158,18,40,0.22)] sm:-mt-24" />

        <p className="relative z-10 mt-2 max-w-sm text-center text-encre-douce">
          Tire au sort tes Secret Santa, garde le secret, et laisse les lutins envoyer les invitations.
        </p>

        <nav aria-label="Actions" className="relative z-10 mt-7 flex w-full max-w-md flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row">
          <ButtonLink href="/nouveau"><Plus size={20} aria-hidden="true" />Nouveau Secret Santa</ButtonLink>
          <ButtonLink href="/mes-secret-santa" variant="secondary"><List size={20} aria-hidden="true" />Mes Secret Santa</ButtonLink>
          {accountsEnabled() && <ButtonLink href="/connexion" variant="secondary">Connexion</ButtonLink>}
        </nav>
      </main>
    </Frame>
  );
}
