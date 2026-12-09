import { and, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db, participant, santa } from "@/db";
import { participantByToken, santaByOrganizerToken } from "@/lib/queries";
import { accountsEnabled, giftPath, loginPath, organizerPath, UUID } from "./config";
import { currentAccount } from "./session";

export type EventAccess = { kind: "link"; token: string } | { kind: "account"; id: string };

export function fromLink(params: Promise<{ token: string }>): Promise<EventAccess> {
  return params.then(({ token }) => ({ kind: "link", token }));
}

export function fromAccount(params: Promise<{ id: string }>): Promise<EventAccess> {
  return params.then(({ id }) => ({ kind: "account", id }));
}

export function organizerAccessPath(access: EventAccess) {
  return access.kind === "link" ? `/orga/${access.token}` : organizerPath(access.id);
}

export function giftAccessPath(access: EventAccess) {
  return access.kind === "link" ? `/cadeau/${access.token}` : giftPath(access.id);
}

async function eventOwner(id: string, next: string) {
  if (!accountsEnabled() || !UUID.test(id)) notFound();
  const owner = await currentAccount();
  if (!owner) redirect(loginPath(next));
  return owner;
}

export async function organizerAccess(access: EventAccess) {
  if (access.kind === "link") {
    const event = await santaByOrganizerToken(access.token);
    if (!event) notFound();
    return event;
  }
  if (access.kind !== "account") notFound();
  const owner = await eventOwner(access.id, organizerPath(access.id));
  const [event] = await db().select().from(santa)
    .where(and(eq(santa.id, access.id), eq(santa.organizerAccountId, owner.id)));
  if (!event) notFound();
  return event;
}

export async function participantAccess(access: EventAccess, suffix = "") {
  if (access.kind === "link") {
    const found = await participantByToken(access.token);
    if (!found?.s.drawnAt) notFound();
    return found;
  }
  if (access.kind !== "account") notFound();
  const owner = await eventOwner(access.id, giftPath(access.id) + suffix);
  const rows = await db().select({ p: participant, s: santa }).from(participant)
    .innerJoin(santa, eq(santa.id, participant.santaId))
    .where(and(eq(participant.santaId, access.id), eq(participant.accountId, owner.id))).limit(2);
  if (rows.length !== 1) notFound();
  return rows[0];
}
