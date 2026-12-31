import { createHmac, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, lt, sql } from "drizzle-orm";
import { account, accountInvitation, accountLink, accountRateLimit, accountSession, db, invitationDelivery, participant, santa } from "@/db";
import { inTransaction, type Transaction } from "@/db/transaction";
import { hashToken } from "@/lib/tokens";
import { emailSchema } from "@/lib/validation";
import { accountsEnabled, loginPath } from "./config";
import { sendAccountMail, type Invitation } from "./mail";
import { attachApproved, INVITATION_AGE, lockEmail } from "./store";

type Event = typeof santa.$inferSelect;
type Player = typeof participant.$inferSelect;

function migrationCandidates(event: Event, people: Player[], owners: { id: string; email: string }[]) {
  const groups = new Map<string, { organizer: boolean; players: Player[] }>();
  const groupFor = (email: string) => {
    const key = email.trim().toLowerCase();
    const group = groups.get(key) ?? { organizer: false, players: [] };
    groups.set(key, group);
    return group;
  };
  groupFor(event.organizerEmail).organizer = true;
  for (const player of people) groupFor(player.email).players.push(player);
  return [...groups].map(([email, { organizer, players }]) => {
    const owner = owners.find((candidate) => candidate.email === email);
    const player = players.length === 1 ? players[0] : undefined;
    const reasons = [
      !emailSchema.safeParse(email).success && "Adresse invalide",
      players.length > 1 && "Plusieurs participations pour cette adresse",
      ((organizer && event.organizerAccountId && event.organizerAccountId !== owner?.id) ||
        players.some((entry) => entry.accountId && entry.accountId !== owner?.id)) && "Conflit de propriétaire",
    ].filter(Boolean);
    return {
      email, organizer, playerCount: players.length, participantId: player?.id ?? null,
      existingAccount: !!owner, organizerLinked: organizer && !!event.organizerAccountId,
      participantLinked: !!player?.accountId, reasons,
    };
  });
}

export async function previewMigration(santaId: string) {
  const [event] = await db().select().from(santa).where(eq(santa.id, santaId));
  if (!event) throw new Error("Événement introuvable");
  const people = await db().select().from(participant).where(eq(participant.santaId, santaId));
  const addresses = [...new Set([event.organizerEmail, ...people.map((p) => p.email)].map((email) => email.trim().toLowerCase()))];
  const owners = await db().select({ id: account.id, email: account.email }).from(account).where(inArray(account.email, addresses));
  const deliveries = await db().select({
    email: invitationDelivery.email, status: invitationDelivery.status, expiresAt: invitationDelivery.expiresAt,
  }).from(invitationDelivery).where(eq(invitationDelivery.santaId, santaId)).orderBy(desc(invitationDelivery.createdAt));
  return migrationCandidates(event, people, owners).map((candidate) => ({
    ...candidate, delivery: deliveries.find((delivery) => delivery.email === candidate.email) ?? null,
  }));
}

export async function approveInvitation(tx: Transaction, scope: typeof accountInvitation.$inferInsert) {
  await tx.insert(accountInvitation).values(scope).onConflictDoUpdate({
    target: [accountInvitation.santaId, accountInvitation.email],
    set: { organizer: sql`${accountInvitation.organizer} or excluded.organizer`, participantId: scope.participantId ?? null },
  });
  const [owner] = await tx.select({ id: account.id, email: account.email }).from(account).where(eq(account.email, scope.email));
  if (owner) await attachApproved(tx, owner, scope.santaId);
}

export async function approveHistorical(santaId: string, email: string) {
  return inTransaction(async (tx) => {
    await lockEmail(tx, email);
    const [event] = await tx.select().from(santa).where(eq(santa.id, santaId)).for("update");
    if (!event) throw new Error("Événement introuvable");
    const people = await tx.select().from(participant).where(eq(participant.santaId, santaId));
    const owners = await tx.select({ id: account.id, email: account.email }).from(account).where(eq(account.email, email));
    const candidate = migrationCandidates(event, people, owners).find((row) => row.email === email);
    if (!candidate || candidate.reasons.length) return false;
    await approveInvitation(tx, { santaId, email, organizer: candidate.organizer, participantId: candidate.participantId });
    return true;
  });
}

function deliverySecret(id: string) {
  const key = process.env.ACCOUNT_INVITATION_SECRET;
  if (!key || Buffer.byteLength(key) < 32) throw new Error("ACCOUNT_INVITATION_SECRET manquant ou trop court");
  return createHmac("sha256", key).update(`santa-invitation:${id}`).digest("base64url");
}

/** What the invitation says about the event. Undefined for organizers: nobody invites them. */
async function invitationFor(santaId: string, email: string): Promise<Invitation | undefined> {
  const [found] = await db().select({
    organizer: accountInvitation.organizer, participantName: participant.name, santaName: santa.name,
    organizerName: santa.organizerName, exchangeDate: santa.exchangeDate, budget: santa.budget, currency: santa.currency,
  }).from(accountInvitation)
    .innerJoin(santa, eq(santa.id, accountInvitation.santaId))
    .innerJoin(participant, eq(participant.id, accountInvitation.participantId))
    .where(and(eq(accountInvitation.santaId, santaId), eq(accountInvitation.email, email)));
  if (!found) return;
  const { organizer, ...invitation } = found;
  return organizer ? undefined : invitation;
}

export async function deliverInvitation(santaId: string, email: string, resend = false): Promise<"sent" | "skipped" | "failed"> {
  if (!accountsEnabled()) return "skipped";
  const attempt = await inTransaction(async (tx) => {
    await lockEmail(tx, email);
    const [scope] = await tx.select().from(accountInvitation)
      .where(and(eq(accountInvitation.santaId, santaId), eq(accountInvitation.email, email)));
    if (!scope?.organizer && !scope?.participantId) return;
    const [last] = await tx.select().from(invitationDelivery)
      .where(and(eq(invitationDelivery.santaId, santaId), eq(invitationDelivery.email, email)))
      .orderBy(desc(invitationDelivery.createdAt)).limit(1);
    if (last && last.expiresAt > new Date()) {
      if (last.status !== "sent") return last;
      if (!resend) return;
    } else if (last && !resend) return;

    const [owner] = await tx.select({ id: account.id }).from(account).where(eq(account.email, email));
    const id = randomUUID();
    const expiresAt = new Date(Date.now() + INVITATION_AGE);
    if (!owner) {
      await tx.insert(accountLink).values({
        tokenHash: hashToken(deliverySecret(id)), email, purpose: "activate", expiresAt,
      });
    }
    const [delivery] = await tx.insert(invitationDelivery).values({
      id, santaId, email, kind: owner ? "login" : "activate", expiresAt,
    }).returning();
    return delivery;
  });
  if (!attempt) return "skipped";

  const invitation = await invitationFor(santaId, email);
  try {
    await sendAccountMail(email, attempt.kind, attempt.kind === "activate"
      ? `/compte/activate#${deliverySecret(attempt.id)}` : loginPath("/mes-secret-santa"),
      // Resend refuses a known key with other content, for instance once the event has been renamed.
      `santa-invitation-${attempt.id}-${hashToken(JSON.stringify(invitation ?? null)).slice(0, 12)}`, invitation);
  } catch {
    await db().update(invitationDelivery).set({ status: "failed" }).where(and(
      eq(invitationDelivery.id, attempt.id), sql`${invitationDelivery.status} <> 'sent'`,
    ));
    return "failed";
  }
  await db().update(invitationDelivery).set({ status: "sent", sentAt: new Date() })
    .where(eq(invitationDelivery.id, attempt.id));
  return "sent";
}

export async function cleanupAccounts() {
  const now = new Date();
  const results = await Promise.all([
    db().delete(accountSession).where(lt(accountSession.expiresAt, now)).returning({ id: accountSession.tokenHash }),
    db().delete(accountLink).where(lt(accountLink.expiresAt, now)).returning({ id: accountLink.id }),
    db().delete(accountRateLimit).where(lt(accountRateLimit.expiresAt, now)).returning({ id: accountRateLimit.key }),
  ]);
  return results.map((rows) => rows.length);
}

