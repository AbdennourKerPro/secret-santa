import { and, eq, or } from "drizzle-orm";
import Link from "next/link";
import { db, participant, santa } from "@/db";
import { giftPath, organizerPath } from "@/lib/account/config";
import { formatDate } from "@/lib/mail";
import { accountLinkClass } from "../compte/AccountPanel";
import { logout } from "../compte/actions";

export async function AccountEvents({ owner }: { owner: { id: string; email: string } }) {
  const events = await db().select({
    id: santa.id, name: santa.name, date: santa.exchangeDate, organizerId: santa.organizerAccountId,
    playerId: participant.id, drawnAt: santa.drawnAt,
  }).from(santa).leftJoin(participant, and(eq(participant.santaId, santa.id), eq(participant.accountId, owner.id)))
    .where(or(eq(santa.organizerAccountId, owner.id), eq(participant.accountId, owner.id)))
    .orderBy(santa.exchangeDate, santa.name);

  return <>
    <div className="mb-7 flex flex-wrap items-baseline justify-between gap-3 text-sm text-or-pale/90">
      <span className="break-all">{owner.email}</span>
      <form action={logout}><button className={accountLinkClass}>Changer de compte</button></form>
    </div>
    {events.length ? <ul className="divide-y divide-or-pale/20 border-y border-or-pale/20">
      {events.map((event) => <li key={event.playerId ?? event.id} className="py-5">
        <h2 className="break-words font-serif text-2xl text-neige">{event.name}</h2>
        <p className="mt-1 text-sm text-or-pale/85">{formatDate(event.date)}</p>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          {event.organizerId === owner.id && <Link className={accountLinkClass} href={organizerPath(event.id)}>Organiser</Link>}
          {event.playerId && event.drawnAt && <Link className={accountLinkClass} href={giftPath(event.id)}>Mon cadeau</Link>}
          {event.playerId && !event.drawnAt && <p className="text-sm text-or-pale/85">En attente du tirage</p>}
        </div>
      </li>)}
    </ul> : <p className="text-or-pale/90">Aucun Secret Santa pour le moment.</p>}
  </>;
}
