import { giftAccessPath, type EventAccess } from "@/lib/account/event-access";
import { Suspense } from "react";
import { CalendarDays, UserRound, Wallet } from "lucide-react";
import { Frame } from "@/components/Frame";
import { formatDate } from "@/lib/mail";
import { loadParticipant } from "./data";
import { Reveal } from "./Reveal";

export function GiftPage({ credential }: { credential: Promise<EventAccess> }) {
  return (
    <Frame>
      <Suspense fallback={<p className="p-8 text-center text-encre-douce">Chargement…</p>}>
        <Gift credential={credential} />
      </Suspense>
    </Frame>
  );
}

async function Gift({ credential }: { credential: Promise<EventAccess> }) {
  const access = await credential;
  const { s, p, receiver } = await loadParticipant(access);

  return (
    <main className="mx-auto flex w-full max-w-[680px] flex-1 flex-col items-center justify-evenly gap-3 px-5 pb-4 pt-1 text-center">
      <div>
        <h1 className="text-balance break-words text-2xl leading-tight text-encre sm:text-3xl">{s.name}</h1>
        {!p.openedAt && <p className="mt-1 text-encre-douce">Bonjour {p.name} !</p>}
      </div>

      {receiver ? <Reveal access={access} base={giftAccessPath(access)} initialReceiver={p.openedAt ? receiver.name : null} gone={receiver.gone} />
        : <p className="text-encre-douce">Le tirage est en préparation. Reviens bientôt !</p>}

      <section aria-label="L'événement" className="w-full max-w-md border-t border-encre/10 pt-4">
        <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-sm text-encre-douce">
          <li className="inline-flex items-center justify-center gap-2"><CalendarDays size={16} strokeWidth={1.5} aria-hidden="true" />{formatDate(s.exchangeDate)}</li>
          <li className="inline-flex items-center justify-center gap-2"><Wallet size={16} strokeWidth={1.5} aria-hidden="true" />Budget {s.budget} {s.currency}</li>
          {s.organizerName && <li className="inline-flex items-center justify-center gap-2 text-encre-douce"><UserRound size={16} strokeWidth={1.5} aria-hidden="true" />Organisé par {s.organizerName}</li>}
        </ul>
        {s.message && <blockquote className="mt-3 text-balance font-serif text-lg italic text-encre">{`«\u00a0${s.message}\u00a0»`}</blockquote>}
      </section>
    </main>
  );
}
