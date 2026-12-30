"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { assignment, db, participant, santa } from "@/db";
import { drawCycle } from "@/lib/draw";
import { appUrl, participantMail, reminderMail, sendMail } from "@/lib/mail";
import { inTransaction } from "@/db/transaction";
import { accountsEnabled, giftPath } from "@/lib/account/config";
import { organizerAccess, organizerAccessPath, type EventAccess } from "@/lib/account/event-access";
import { approveInvitation, deliverInvitation } from "@/lib/account/invitations";
import { lockEmail } from "@/lib/account/store";
import { notifyAccount } from "@/lib/push";
import { hashToken, newToken } from "@/lib/tokens";
import { eventSchema, fieldErrors, MAX_PARTICIPANTS, participantSchema, type FieldErrors } from "@/lib/validation";

export type ActionState = { ok?: string; error?: string; errors?: FieldErrors; values?: Record<string, string> };

function playerUrl(id: string, accountId: string | null, token: string) {
  return appUrl() + (accountsEnabled() && accountId ? giftPath(id) : "/cadeau/" + token);
}

function mailFor(s: typeof santa.$inferSelect, p: { name: string }, url: string) {
  return participantMail({
    santaName: s.name, participantName: p.name, organizerName: s.organizerName, exchangeDate: s.exchangeDate,
    budget: s.budget, currency: s.currency, message: s.message, url, accountAccess: url.includes("/evenements/"),
  });
}

/** Name, date, budget and message stay editable after the draw: participants read them live on their page. */
export async function updateEvent(access: EventAccess, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const s = await organizerAccess(access);
  const input = {
    name: String(formData.get("name") ?? ""),
    exchangeDate: String(formData.get("exchangeDate") ?? ""),
    budget: String(formData.get("budget") ?? ""),
    message: String(formData.get("message") ?? ""),
  };
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: input }; // React resets the form: send back what was typed
  await db().update(santa).set(parsed.data).where(eq(santa.id, s.id));
  revalidatePath(organizerAccessPath(access));
  return { ok: "Informations mises à jour." };
}

export async function addParticipant(access: EventAccess, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const s = await organizerAccess(access);
  if (s.drawnAt) return { error: "Le tirage est déjà fait : on ne peut plus ajouter de participants." };
  const parsed = participantSchema.safeParse({ name: formData.get("name") ?? "", email: formData.get("email") ?? "" });
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const { email, name } = parsed.data;
  const enabled = accountsEnabled();
  const added = await inTransaction(async (tx) => {
    if (enabled) await lockEmail(tx, email);
    const [event] = await tx.select().from(santa).where(eq(santa.id, s.id)).for("update");
    if (!event || event.drawnAt) return { error: "Le tirage est déjà fait." };
    const existing = await tx.select().from(participant).where(eq(participant.santaId, s.id));
    if (existing.length >= MAX_PARTICIPANTS) return { error: "Nombre maximum de participants atteint." };
    if (existing.some((p) => p.email.trim().toLowerCase() === email)) return { errors: { email: ["Cette adresse est déjà dans la liste."] } };
    const [player] = await tx.insert(participant).values({ santaId: s.id, email, name }).returning();
    if (enabled) {
      await approveInvitation(tx, {
        santaId: s.id, email, participantId: player.id,
        organizer: !!event.organizerAccountId && event.organizerEmail.trim().toLowerCase() === email,
      });
    }
    return { player };
  });
  if (!added.player) return added;
  if (enabled) {
    try {
      if (await deliverInvitation(s.id, email, true) === "failed") throw new Error();
    } catch {
      revalidatePath(organizerAccessPath(access));
      return { error: "Participant ajouté. L’invitation au compte n’a pas pu être envoyée. La personne peut demander un lien depuis la page de connexion." };
    }
  }
  revalidatePath(organizerAccessPath(access));
  return { ok: `${parsed.data.name} ajouté(e).` };
}

export async function removeParticipant(access: EventAccess, participantId: string): Promise<void> {
  const s = await organizerAccess(access);
  if (s.drawnAt) throw new Error("Tirage déjà fait");
  await inTransaction(async (tx) => {
    const [event] = await tx.select().from(santa).where(eq(santa.id, s.id)).for("update");
    if (!event || event.drawnAt) throw new Error("Tirage déjà fait");
    await tx.delete(participant).where(and(eq(participant.id, participantId), eq(participant.santaId, s.id)));
  });
  revalidatePath(organizerAccessPath(access));
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- signature required by useActionState
export async function runDraw(access: EventAccess, _prev: ActionState): Promise<ActionState> {
  const s = await organizerAccess(access);
  const draw = await inTransaction(async (tx) => {
    const [event] = await tx.select().from(santa).where(eq(santa.id, s.id)).for("update");
    if (!event || event.drawnAt) return { error: "Le tirage a déjà été lancé." };
    const people = await tx.select().from(participant).where(eq(participant.santaId, s.id)).orderBy(participant.createdAt);
    if (people.length < 3) return { error: "Il faut au moins 3 participants pour lancer le tirage." };
    const pairs = drawCycle(people.map((p) => p.id));
    const tokens = new Map(people.map((p) => [p.id, newToken()]));
    await tx.insert(assignment).values(pairs.map((pair) => ({ santaId: s.id, ...pair })));
    for (const p of people) {
      await tx.update(participant).set({ tokenHash: hashToken(tokens.get(p.id)!) }).where(eq(participant.id, p.id));
    }
    await tx.update(santa).set({ drawnAt: new Date() }).where(eq(santa.id, s.id));
    return { people, tokens };
  }).catch(() => ({ error: "Le tirage a échoué. Vérifie son état avant de réessayer." } as const));
  if (!("people" in draw) || !draw.people) return { error: draw.error };
  const { people, tokens } = draw;
  after(() => Promise.all(people.map((p) => notifyAccount(p.accountId, {
    title: "Le tirage est fait !", body: `${s.name} : découvre à qui tu offres un cadeau.`, url: giftPath(s.id), tag: giftPath(s.id),
  }))));

  const results = await Promise.allSettled(
    people.map(async (p) => {
      await sendMail({ to: p.email, ...mailFor(s, p, playerUrl(s.id, p.accountId, tokens.get(p.id)!)) });
      await db().update(participant).set({ emailSentAt: new Date() }).where(eq(participant.id, p.id));
    }),
  );
  const failed = results.filter((r) => r.status === "rejected").length;
  results.forEach((r) => r.status === "rejected" && console.error("Mail participant non envoyé", r.reason));
  revalidatePath(organizerAccessPath(access));
  return failed
    ? { error: `Tirage fait, mais ${failed} e-mail(s) n'ont pas pu partir. Utilise « Renvoyer » sur les lignes concernées.` }
    : { ok: "Tirage fait ! Chaque participant a reçu son e-mail." };
}

export type ReminderState = { status?: "sent" | "error"; message?: string };

/**
 * Sends a participant a fresh link to their space. Links are only stored hashed, so a new one is issued
 * (the previous one stops working). If the mail fails, the previous link is restored so nothing is lost.
 * Someone whose draw mail never left gets that mail; everyone else gets a reminder that does not reveal the draw.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- signature required by useActionState
export async function sendReminder(access: EventAccess, participantId: string, _prev: ReminderState): Promise<ReminderState> {
  const s = await organizerAccess(access);
  if (!s.drawnAt) return { status: "error", message: "Le tirage n'est pas encore fait." };
  const [p] = await db().select().from(participant).where(and(eq(participant.id, participantId), eq(participant.santaId, s.id))).limit(1);
  if (!p) return { status: "error", message: "Participant introuvable." };

  const playerToken = newToken();
  const accountAccess = accountsEnabled() && !!p.accountId;
  const url = playerUrl(s.id, p.accountId, playerToken);
  const content = p.emailSentAt
    ? reminderMail({ santaName: s.name, participantName: p.name, organizerName: s.organizerName, exchangeDate: s.exchangeDate, budget: s.budget, currency: s.currency, url, accountAccess })
    : mailFor(s, p, url);
  if (!accountAccess) await db().update(participant).set({ tokenHash: hashToken(playerToken) }).where(eq(participant.id, p.id));
  try {
    await sendMail({ to: p.email, ...content });
  } catch (e) {
    console.error("Rappel non envoyé", e);
    // Only roll back our own link, in case another send replaced it meanwhile.
    if (!accountAccess) await db().update(participant).set({ tokenHash: p.tokenHash }).where(and(eq(participant.id, p.id), eq(participant.tokenHash, hashToken(playerToken))));
    return { status: "error", message: "L'e-mail n'a pas pu partir. Réessaie dans un instant." };
  }
  await db().update(participant).set({ emailSentAt: new Date() }).where(eq(participant.id, p.id));
  revalidatePath(organizerAccessPath(access));
  return { status: "sent", message: p.emailSentAt ? "Rappel envoyé" : "E-mail envoyé" };
}
