import { and, eq, or, sql } from "drizzle-orm";
import { CalendarDays, Plus } from "lucide-react";
import { ButtonLink, buttonClass } from "@/components/Buttons";
import { panelClass } from "@/components/Frame";
import { db, participant, santa } from "@/db";
import { giftPath, organizerPath } from "@/lib/account/config";
import { formatDate } from "@/lib/mail";
import { MIN_PARTICIPANTS } from "@/lib/validation";
import { logout } from "../compte/actions";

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

function UpcomingEvent({ event, organizes, main }: { event: Event; organizes: boolean; main: boolean }) {
  const step = nextStep(event, organizes);
  const organize = organizerPath(event.id);
  return (
    <li className={panelClass}>
      <h2 className="break-words text-2xl leading-tight text-neige">{event.name}</h2>
      <p className="mt-2 flex items-center gap-2 text-sm text-or-pale/80">
        <CalendarDays size={17} strokeWidth={1.6} className="shrink-0" aria-hidden="true" />{formatDate(event.date)}
      </p>
      <p className="mt-4 text-or-pale">{step.status}</p>
      {(step.href || organizes) && (
        <div className="mt-5 grid gap-3 sm:flex">
          {step.href && <ButtonLink href={step.href} variant={main ? "primary" : "secondary"}>{step.label}</ButtonLink>}
          {organizes && step.href !== organize && <ButtonLink href={organize} variant="secondary">Organiser</ButtonLink>}
        </div>
      )}
    </li>
  );
}

export async function AccountEvents({ owner, children }: { owner: { id: string; email: string }; children?: React.ReactNode }) {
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
      <div className={panelClass}>
        <h2 className="text-2xl leading-tight text-neige">Aucun événement à venir</h2>
        <p className="mt-3 text-or-pale/90">Organise le tien en deux minutes. Si quelqu’un t’invite avec l’adresse {owner.email}, son événement apparaîtra ici.</p>
        <ButtonLink href="/nouveau" className="mt-5 w-full sm:w-auto">{create}</ButtonLink>
      </div>
    )}

    {children}

    {past.length > 0 && (
      <section aria-labelledby="passes" className="mt-12">
        <h2 id="passes" className="text-xl text-neige">Événements passés</h2>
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
      </section>
    )}

    <section aria-labelledby="compte" className="mt-12 border-t border-or-pale/15 pt-6">
      <h2 id="compte" className="text-xl text-neige">Mon compte</h2>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <p className="min-w-0 break-all text-or-pale/85">{owner.email}</p>
        <form action={logout}><button className={buttonClass({ variant: "quiet", size: "sm" })}>Se déconnecter</button></form>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <ButtonLink href="/confidentialite" variant="quiet" size="sm">Confidentialité</ButtonLink>
        <ButtonLink href="/compte/supprimer" variant="quiet" size="sm">Supprimer mon compte</ButtonLink>
      </div>
    </section>
  </>;
}
