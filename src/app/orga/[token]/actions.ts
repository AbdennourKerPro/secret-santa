"use server";

import { and, asc, eq, inArray, isNull, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { assignment, db, participant, santa } from "@/db";
import { drawCycle } from "@/lib/draw";
import { appUrl, cancelledMail, MailError, participantMail, reminderMail, sendMail, sendMails } from "@/lib/mail";
import { inTransaction } from "@/db/transaction";
import { accountsEnabled, giftPath } from "@/lib/account/config";
import { organizerAccess, organizerAccessPath, type EventAccess } from "@/lib/account/event-access";
import { isGone } from "@/lib/account/deletion";
import { approveInvitation, deliverInvitation } from "@/lib/account/invitations";
import { allowDaily, DAILY } from "@/lib/account/rate-limit";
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

type Player = typeof participant.$inferSelect;

/** Mails everyone their access in one go and notes who got it. Returns what to tell the organizer about the others. */
async function mailDraw(s: typeof santa.$inferSelect, people: Player[], tokens: Map<string, string>): Promise<ActionState> {
  const errors = await sendMails(people.map((p) => ({ to: p.email, ...mailFor(s, p, playerUrl(s.id, p.accountId, tokens.get(p.id)!)) })));
  const reached = people.filter((_, i) => !errors[i]).map((p) => p.id);
  if (reached.length) await db().update(participant).set({ emailSentAt: new Date() }).where(inArray(participant.id, reached));
  const failed = errors.filter((e) => e !== null);
  for (const e of failed) console.error("Mail participant non envoyé", e.message);
  if (!failed.length) return { ok: "Chaque participant a reçu son e-mail." };
  return {
    error: `${failed.length} e-mail(s) n’ont pas pu partir. ` + (failed.some((e) => e.quota)
      ? "La limite d’envoi du site est atteinte pour aujourd’hui : renvoie-les demain." : "Renvoie-les dans un instant."),
  };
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
  if (enabled && !await allowDaily("invitation", s.organizerAccountId ?? s.id)) {
    return { error: `Tu as envoyé ${DAILY.invitation} invitations aujourd’hui, le maximum par jour. Ajoute les autres demain.` };
  }
  if (enabled && !await allowDaily("invited", email)) return { error: "Cette adresse ne peut plus recevoir d’invitation aujourd’hui. Réessaie demain." };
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
      return { error: "Participant ajouté. L’invitation au compte n’a pas pu être envoyée. La personne peut choisir « Créer un compte » sur le site avec cette adresse." };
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

  const result = await mailDraw(s, people, tokens);
  revalidatePath(organizerAccessPath(access));
  return result;
}

/** Sends the draw mail again to everyone it never reached. Their link was never delivered, so a new one replaces it. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- signature required by useActionState
export async function resendUnsent(access: EventAccess, _prev: ActionState): Promise<ActionState> {
  const s = await organizerAccess(access);
  if (!s.drawnAt) return { error: "Le tirage n’est pas encore fait." };
  const people = await db().select().from(participant)
    .where(and(eq(participant.santaId, s.id), isNull(participant.emailSentAt), ne(participant.email, ""))).orderBy(asc(participant.createdAt));
  const tokens = new Map(people.map((p) => [p.id, newToken()]));
  await inTransaction(async (tx) => {
    for (const p of people) await tx.update(participant).set({ tokenHash: hashToken(tokens.get(p.id)!) }).where(eq(participant.id, p.id));
  });
  const result = people.length ? await mailDraw(s, people, tokens) : { ok: "Chaque participant a reçu son e-mail." };
  revalidatePath(organizerAccessPath(access));
  return result;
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
  if (isGone(p)) return { status: "error", message: "Cette personne a supprimé son compte." };

  if (!await allowDaily("reminder", p.id)) return { status: "error", message: `Déjà ${DAILY.reminder} e-mails aujourd’hui. Réessaie demain.` };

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
    return { status: "error", message: e instanceof MailError && e.quota
      ? "La limite d’envoi du site est atteinte pour aujourd’hui. Réessaie demain." : "L’e-mail n’a pas pu partir. Réessaie dans un instant." };
  }
  await db().update(participant).set({ emailSentAt: new Date() }).where(eq(participant.id, p.id));
  revalidatePath(organizerAccessPath(access));
  return { status: "sent", message: p.emailSentAt ? "Rappel envoyé" : "E-mail envoyé" };
}

/**
 * Erases the event for everyone: draw, lists, messages and pictures. The others are told only if the organizer wants it,
 * by notification or else by mail.
 */
export async function deleteEvent(access: EventAccess, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const s = await organizerAccess(access);
  const removed = await inTransaction(async (tx) => {
    // The same lock as the draw: a draw launched on another screen is seen here.
    const [event] = await tx.select().from(santa).where(eq(santa.id, s.id)).for("update");
    if (!event) return { people: [] };
    if (event.drawnAt && formData.get("understood") !== "on") {
      return { error: "Le tirage est fait. Coche la case pour confirmer que tu effaces l’événement de tout le monde." };
    }
    const people = await tx.select().from(participant).where(eq(participant.santaId, s.id));
    await tx.delete(santa).where(eq(santa.id, s.id));
    return { people };
  }).catch((e) => {
    console.error("Suppression d’événement impossible", e);
    return { error: "La suppression n’a pas marché et rien n’a été effacé. Réessaie dans un instant." };
  });
  if (!("people" in removed) || !removed.people) return { error: removed.error };

  if (formData.get("notify") === "on") {
    const organizer = s.organizerEmail.trim().toLowerCase();
    const others = removed.people.filter((p) => !isGone(p) && p.email.trim().toLowerCase() !== organizer);
    after(async () => {
      const reached = await Promise.all(others.map((p) => notifyAccount(p.accountId, {
        title: "Secret Santa annulé", body: s.name, url: "/mes-secret-santa", tag: giftPath(s.id),
      })));
      const errors = await sendMails(others.filter((_, i) => !reached[i])
        .map((p) => ({ to: p.email, ...cancelledMail({ santaName: s.name, participantName: p.name, organizerName: s.organizerName }) })));
      for (const e of errors) if (e) console.error("Mail d’annulation non envoyé", e.message);
    });
  }
  return { ok: "Événement supprimé." };
}
