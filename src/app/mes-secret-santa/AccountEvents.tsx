import { and, eq, or, sql } from "drizzle-orm";
import { ChevronDown, Plus } from "lucide-react";
import { ButtonLink, buttonClass } from "@/components/Buttons";
import { panelClass } from "@/components/Frame";
import { db, participant, santa } from "@/db";
import { giftPath, organizerPath } from "@/lib/account/config";
import { formatDate } from "@/lib/mail";
import { MIN_PARTICIPANTS } from "@/lib/validation";

type Event = Awaited<ReturnType<typeof eventsOf>>[number];

function eventsOf(accountId: string) {
  return db().select({
    id: santa.id, name: santa.name, date: santa.exchangeDate, organizerId: santa.organizerAccountId, organizerName: santa.organizerName,
    playerId: participant.id, openedAt: participant.openedAt, drawnAt: santa.drawnAt,
    past: sql<boolean>`${santa.exchangeDate} < current_date`,
    people: sql<number>`(select count(*)::int from participant as p where p.santa_id = ${santa.id})`,
  }).from(santa).leftJoin(participant, and(eq(participant.santaId, santa.id), eq(participant.accountId, accountId)))
    .where(or(eq(santa.organizerAccountId, accountId), eq(participant.accountId, accountId)))
    .orderBy(santa.exchangeDate, santa.name);
}

/** Where the event stands for this person, and the button that moves it forward. */
function nextStep(event: Event, organizes: boolean) {
  const gift = giftPath(event.id);
  if (event.drawnAt && event.playerId) {
    return event.openedAt ? { status: "Tu sais à qui tu offres un cadeau.", href: gift, label: "Voir mon tirage" }
      : { status: "Le tirage est fait : découvre à qui tu offres un cadeau.", href: gift, label: "Ouvrir mon cadeau" };
  }
  if (event.drawnAt) return { status: "Le tirage est fait.", href: organizerPath(event.id), label: "Suivre l’événement" };
  if (!organizes) return { status: `${event.organizerName} n’a pas encore lancé le tirage. Tu recevras un e-mail.` };
  const missing = MIN_PARTICIPANTS - event.people;
  return missing > 0
    ? { status: `Ajoute encore ${missing} participant${missing > 1 ? "s" : ""} pour pouvoir lancer le tirage.`, href: organizerPath(event.id), label: "Ajouter des participants" }
    : { status: `${event.people} participants. Tu peux lancer le tirage quand la liste est complète.`, href: organizerPath(event.id), label: "Préparer le tirage" };
}

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/** The day of the exchange, read at a glance like a page of a calendar. */
function Day({ date }: { date: string }) {
  const [, month, day] = date.split("-").map(Number);
  return (
    <p className="flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-black/25 text-or-pale ring-1 ring-inset ring-or-pale/15">
      <span className="sr-only">{formatDate(date)}</span>
      <span aria-hidden="true" className="font-display text-[1.75rem] leading-none text-neige">{day}</span>
      <span aria-hidden="true" className="mt-1 text-xs">{MONTHS[month - 1]}</span>
    </p>
  );
}

function UpcomingEvent({ event, organizes, main }: { event: Event; organizes: boolean; main: boolean }) {
  const step = nextStep(event, organizes);
  const organize = organizerPath(event.id);
  return (
    <li className={panelClass}>
      <div className="flex items-center gap-4">
        <Day date={event.date} />
        <div className="min-w-0">
          <h2 className="break-words text-[1.375rem] leading-tight text-neige">{event.name}</h2>
          {organizes && <p className="mt-1 text-sm text-or">Tu l’organises</p>}
        </div>
      </div>
      <p className="mt-4 text-or-pale/90">{step.status}</p>
      {(step.href || organizes) && (
        <div className="mt-5 flex flex-wrap gap-3">
          {step.href && <ButtonLink href={step.href} variant={main ? "primary" : "secondary"} className="flex-1 whitespace-nowrap sm:flex-none">{step.label}</ButtonLink>}
          {organizes && step.href !== organize && <ButtonLink href={organize} variant="quiet">Organiser</ButtonLink>}
        </div>
      )}
    </li>
  );
}

export async function AccountEvents({ owner }: { owner: { id: string; email: string } }) {
  const events = await eventsOf(owner.id);
  const upcoming = events.filter((event) => !event.past);
  // The one white button of the page: a gift still to open, otherwise the nearest event.
  const main = upcoming.find((event) => event.drawnAt && event.playerId && !event.openedAt) ?? upcoming[0];
  const past = events.filter((event) => event.past).reverse();
  const create = <><Plus size={19} aria-hidden="true" />Organiser un Secret Santa</>;

  return <>
    {upcoming.length ? <>
      <ul className="grid gap-4">
        {upcoming.map((event) => <UpcomingEvent key={event.id} event={event} organizes={event.organizerId === owner.id} main={event === main} />)}
      </ul>
      <ButtonLink href="/nouveau" variant="secondary" className="mt-6 w-full sm:w-auto">{create}</ButtonLink>
    </> : (
      <div className={`${panelClass} text-center sm:text-left`}>
        <h2 className="text-2xl leading-tight text-neige">Aucun événement à venir</h2>
        <p className="mt-3 text-or-pale/90">Organise le tien en deux minutes. Si quelqu’un t’invite avec l’adresse {owner.email}, son événement apparaîtra ici.</p>
        <ButtonLink href="/nouveau" className="mt-6 w-full sm:w-auto">{create}</ButtonLink>
      </div>
    )}

    {past.length > 0 && (
      <details className="group mt-10">
        <summary className={buttonClass({ variant: "quiet", size: "sm", className: "cursor-pointer list-none [&::-webkit-details-marker]:hidden" })}>
          Événements passés ({past.length})
          <ChevronDown size={17} className="transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <ul className="mt-3 divide-y divide-or-pale/15">
          {past.map((event) => (
            <li key={event.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4">
              <div className="min-w-0 max-w-full">
                <p className="truncate font-semibold text-or-pale">{event.name}</p>
                <p className="mt-0.5 text-sm text-or-pale/75">{formatDate(event.date)}</p>
              </div>
              <div className="flex gap-2">
                {event.playerId && event.drawnAt && <ButtonLink href={giftPath(event.id)} variant="quiet" size="sm">Revoir</ButtonLink>}
                {event.organizerId === owner.id && <ButtonLink href={organizerPath(event.id)} variant="quiet" size="sm">Organiser</ButtonLink>}
              </div>
            </li>
          ))}
        </ul>
      </details>
    )}
  </>;
}
