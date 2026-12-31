import { and, eq, inArray, ne, or, sql } from "drizzle-orm";
import { account, accountInvitation, accountLink, assignment, db, message, participant, santa, wishlist } from "@/db";
import { inTransaction } from "@/db/transaction";
import { hashToken, newToken } from "@/lib/tokens";
import { lockEmail } from "./store";

/** Shown to the others in place of the name. The empty address is what marks the person as gone: see isGone. */
const GONE = "Compte supprimé";

/** This person deleted their account after the draw. Their place stays, so that the others keep their own draw. */
export const isGone = (person: { email: string }) => person.email === "";

type Owner = { id: string; email: string };
const organizes = (owner: Owner, accountId: string | null, email: string) => accountId === owner.id || email.trim().toLowerCase() === owner.email;

// The address is verified, so it also covers a place or an event that was never linked to the account.
const plays = (owner: Owner) => or(eq(participant.accountId, owner.id), sql`lower(trim(${participant.email})) = ${owner.email}`);
const runs = (owner: Owner) => or(eq(santa.organizerAccountId, owner.id), sql`lower(trim(${santa.organizerEmail})) = ${owner.email}`);

/** What the person must know before deleting: the events that end with them, and the ones that go on. */
export async function deletionPreview(owner: Owner) {
  const events = await db().select({
    name: santa.name, drawnAt: santa.drawnAt, organizerId: santa.organizerAccountId, organizerEmail: santa.organizerEmail,
    playerId: participant.id, past: sql<boolean>`${santa.exchangeDate} < current_date`,
  }).from(santa).leftJoin(participant, and(eq(participant.santaId, santa.id), plays(owner)))
    .where(or(runs(owner), plays(owner)))
    .orderBy(santa.exchangeDate, santa.name);
  const names = (keep: (event: (typeof events)[number]) => boolean) => events.filter(keep).map((event) => event.name);
  return {
    deleted: names((e) => organizes(owner, e.organizerId, e.organizerEmail) && !e.drawnAt),
    orphaned: names((e) => organizes(owner, e.organizerId, e.organizerEmail) && !!e.drawnAt && !e.past),
    giving: names((e) => !!e.playerId && !!e.drawnAt && !e.past),
  };
}

/**
 * Erases the account and everything the person wrote. An event still waiting for its draw disappears with its organizer.
 * Once drawn, it belongs to the others too: it stays, without the person's name, address, list, messages or pictures.
 */
export async function deleteAccount(owner: Owner) {
  await inTransaction(async (tx) => {
    await lockEmail(tx, owner.email);
    const involved = await tx.select({ id: santa.id }).from(santa)
      .leftJoin(participant, and(eq(participant.santaId, santa.id), plays(owner)))
      .where(or(runs(owner), plays(owner)));
    // The same lock as the draw: it cannot start halfway through.
    const events = involved.length
      ? await tx.select().from(santa).where(inArray(santa.id, involved.map((e) => e.id))).orderBy(santa.id).for("update") : [];

    for (const event of events) {
      const mineToRun = organizes(owner, event.organizerAccountId, event.organizerEmail);
      const mine = and(eq(participant.santaId, event.id), plays(owner));
      if (!event.drawnAt) {
        if (mineToRun) await tx.delete(santa).where(eq(santa.id, event.id));
        else await tx.delete(participant).where(mine);
        continue;
      }
      if (mineToRun) {
        // The unknown token closes the private organizer link.
        await tx.update(santa).set({ organizerName: "", organizerEmail: "", organizerAccountId: null, organizerTokenHash: hashToken(newToken()) })
          .where(eq(santa.id, event.id));
      }
      const [player] = await tx.select({ id: participant.id }).from(participant).where(mine);
      if (player) {
        const given = eq(message.giverId, player.id);
        const received = inArray(message.giverId, tx.select({ id: assignment.giverId }).from(assignment).where(eq(assignment.receiverId, player.id)));
        await tx.delete(message).where(or(and(given, eq(message.fromGiver, true)), and(received, eq(message.fromGiver, false))));
        await tx.update(message).set({ giverReaction: null }).where(given);
        await tx.update(message).set({ receiverReaction: null }).where(received);
        await tx.delete(wishlist).where(eq(wishlist.participantId, player.id));
        await tx.update(participant).set({ name: GONE, email: "", tokenHash: null, accountId: null }).where(eq(participant.id, player.id));
      }
      // Nobody left to read it: the event goes too.
      const remaining = await tx.select({ id: participant.id }).from(participant).where(and(eq(participant.santaId, event.id), ne(participant.email, ""))).limit(1);
      if (!remaining.length && (mineToRun || event.organizerEmail === "")) await tx.delete(santa).where(eq(santa.id, event.id));
    }

    await tx.delete(accountInvitation).where(eq(accountInvitation.email, owner.email));
    await tx.delete(accountLink).where(eq(accountLink.email, owner.email));
    await tx.delete(account).where(eq(account.id, owner.id)); // sessions and notifications follow
  });
}
