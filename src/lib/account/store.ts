import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { account, accountInvitation, accountLink, accountSession, db, participant, santa } from "@/db";
import { inTransaction, type Transaction } from "@/db/transaction";
import { hashToken, newToken } from "@/lib/tokens";
import { ACCOUNT_TOKEN, safeReturn } from "./config";

export const SESSION_AGE = 30 * 24 * 60 * 60;
export type Purpose = "activate" | "reset";
export const LINK_AGE: Record<Purpose, number> = { activate: 24 * 60 * 60_000, reset: 30 * 60_000 };
/** Longer than for a link someone just asked for: an invitation may wait in a mailbox. */
export const INVITATION_AGE = 7 * 24 * 60 * 60_000;

export async function lockEmail(tx: Transaction, email: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${email}, 0))`);
}

export async function linkBySecret(secret: string, purpose: Purpose) {
  if (!ACCOUNT_TOKEN.test(secret)) return;
  const [link] = await db().select().from(accountLink).where(and(
    eq(accountLink.tokenHash, hashToken(secret)), eq(accountLink.purpose, purpose),
    gt(accountLink.expiresAt, new Date()), isNull(accountLink.consumedAt),
  ));
  return link;
}

export async function attachApproved(tx: Transaction, owner: { id: string; email: string }, santaId?: string) {
  const scopes = await tx.select().from(accountInvitation).where(and(eq(accountInvitation.email, owner.email),
    santaId ? eq(accountInvitation.santaId, santaId) : undefined)).orderBy(accountInvitation.santaId);
  for (const scope of scopes) {
    // All approved roles for this address in an event must agree with the snapshot.
    const [event] = await tx.select().from(santa).where(eq(santa.id, scope.santaId)).for("update");
    if (!event) continue;
    if (scope.organizer && (event.organizerEmail.trim().toLowerCase() !== owner.email ||
      (event.organizerAccountId && event.organizerAccountId !== owner.id))) continue;
    if (scope.participantId) {
      const roster = await tx.select().from(participant).where(eq(participant.santaId, event.id));
      const people = roster.filter((player) => player.email.trim().toLowerCase() === owner.email);
      if (people.length !== 1 || people[0].id !== scope.participantId ||
        (people[0].accountId && people[0].accountId !== owner.id)) continue;
      await tx.update(participant).set({ accountId: owner.id }).where(and(
        eq(participant.id, scope.participantId), isNull(participant.accountId),
      ));
    }
    if (scope.organizer) {
      await tx.update(santa).set({ organizerAccountId: owner.id }).where(and(
        eq(santa.id, event.id), isNull(santa.organizerAccountId),
      ));
    }
  }
}

export async function newSession(tx: Transaction, accountId: string, previous?: string) {
  const secret = newToken();
  const expiresAt = new Date(Date.now() + SESSION_AGE * 1000);
  if (previous && ACCOUNT_TOKEN.test(previous)) {
    await tx.delete(accountSession).where(eq(accountSession.tokenHash, hashToken(previous)));
  }
  await tx.insert(accountSession).values({ accountId, tokenHash: hashToken(secret), expiresAt });
  return { secret, expiresAt };
}

export async function completeLink(link: typeof accountLink.$inferSelect, passwordHash: string, previous?: string) {
  return inTransaction(async (tx) => {
    await lockEmail(tx, link.email);
    const [usable] = await tx.select().from(accountLink).where(and(
      eq(accountLink.id, link.id), eq(accountLink.purpose, link.purpose),
      gt(accountLink.expiresAt, new Date()), isNull(accountLink.consumedAt),
    ));
    if (!usable) return { status: "expired" } as const;

    const [existing] = await tx.select().from(account).where(eq(account.email, link.email));
    if (usable.purpose === "activate" && existing) return { status: "login" } as const;
    if (usable.purpose === "reset" && (!existing || usable.accountId !== existing.id)) {
      return { status: "expired" } as const;
    }

    let accountId: string;
    if (existing) {
      accountId = existing.id;
      await tx.update(account).set({ passwordHash }).where(eq(account.id, existing.id));
      await tx.delete(accountSession).where(eq(accountSession.accountId, existing.id));
    } else {
      const [created] = await tx.insert(account).values({ email: link.email, passwordHash }).returning({ id: account.id });
      accountId = created.id;
    }
    await attachApproved(tx, { id: accountId, email: link.email });
    await tx.update(accountLink).set({ consumedAt: new Date() }).where(and(
      eq(accountLink.email, link.email), or(eq(accountLink.id, usable.id), eq(accountLink.purpose, "reset")),
      isNull(accountLink.consumedAt),
    ));
    return { status: "ok", session: await newSession(tx, accountId, previous), next: safeReturn(usable.returnTo) } as const;
  });
}
