import { giftAccessPath, type EventAccess } from "@/lib/account/event-access";
import { Suspense } from "react";
import { CalendarDays, UserRound, Wallet } from "lucide-react";
import { Frame } from "@/components/Frame";
import { formatDate } from "@/lib/mail";
import { loadParticipant } from "./data";
import { Reveal } from "./Reveal";

export function GiftPage({ credential }: { credential: Promise<EventAccess> }) {
  return (
    <Frame glow="center">
      <Suspense fallback={<p className="p-8 text-center text-or-pale/80">Chargement…</p>}>
        <Gift credential={credential} />
      </Suspense>
    </Frame>
  );
}

async function Gift({ credential }: { credential: Promise<EventAccess> }) {
  const access = await credential;
  const { s, p, receiver } = await loadParticipant(access);

  return (
    <main className="mx-auto flex w-full max-w-[680px] flex-1 flex-col items-center px-5 pb-[calc(var(--nav-space)+1.25rem)] pt-4 text-center">
      <h1 className="text-balance break-words text-2xl leading-tight text-neige sm:text-3xl">{s.name}</h1>
      <p className="mt-2 text-or-pale/85">Bonjour {p.name} !</p>

      {receiver ? <Reveal access={access} base={giftAccessPath(access)} initialReceiver={p.openedAt ? receiver.name : null} gone={receiver.gone} />
        : <p className="my-12 text-or-pale">Le tirage est en préparation. Reviens bientôt !</p>}

      <section aria-label="L'événement" className="mt-4 w-full max-w-md border-t border-or-pale/15 pt-6">
        <ul className="grid gap-2 text-or-pale/90">
          <li className="inline-flex items-center justify-center gap-2"><CalendarDays size={18} strokeWidth={1.5} aria-hidden="true" />{formatDate(s.exchangeDate)}</li>
          <li className="inline-flex items-center justify-center gap-2"><Wallet size={18} strokeWidth={1.5} aria-hidden="true" />Budget {s.budget} {s.currency}</li>
          {s.organizerName && <li className="inline-flex items-center justify-center gap-2 text-or-pale/90"><UserRound size={18} strokeWidth={1.5} aria-hidden="true" />Organisé par {s.organizerName}</li>}
        </ul>
        {s.message && <blockquote className="mt-5 text-balance font-serif text-lg italic text-neige/90">{`«\u00a0${s.message}\u00a0»`}</blockquote>}
      </section>
    </main>
  );
}
