"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { assignment, db, participant, santa } from "@/db";
import { drawCycle } from "@/lib/draw";
import { appUrl, participantMail, reminderMail, sendMail } from "@/lib/mail";
import { participantsOf, santaByOrganizerToken } from "@/lib/queries";
import { hashToken, newToken } from "@/lib/tokens";
import { eventSchema, fieldErrors, MAX_PARTICIPANTS, participantSchema, type FieldErrors } from "@/lib/validation";

export type ActionState = { ok?: string; error?: string; errors?: FieldErrors; values?: Record<string, string> };

// Every action re-checks the organizer token: pages being private is not enough.
async function authorize(token: string) {
  const s = await santaByOrganizerToken(token);
  if (!s) throw new Error("Lien invalide");
  return s;
}

function mailFor(s: typeof santa.$inferSelect, p: { name: string }, playerToken: string) {
  return participantMail({
    santaName: s.name, participantName: p.name, organizerName: s.organizerName, exchangeDate: s.exchangeDate,
    budget: s.budget, currency: s.currency, message: s.message, url: `${appUrl()}/cadeau/${playerToken}`,
  });
}

/** Name, date, budget and message stay editable after the draw: participants read them live on their page. */
export async function updateEvent(token: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const s = await authorize(token);
  const input = {
    name: String(formData.get("name") ?? ""),
    exchangeDate: String(formData.get("exchangeDate") ?? ""),
    budget: String(formData.get("budget") ?? ""),
    message: String(formData.get("message") ?? ""),
  };
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: input }; // React resets the form: send back what was typed
  await db().update(santa).set(parsed.data).where(eq(santa.id, s.id));
  revalidatePath(`/orga/${token}`);
  return { ok: "Informations mises à jour." };
}

export async function addParticipant(token: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const s = await authorize(token);
  if (s.drawnAt) return { error: "Le tirage est déjà fait : on ne peut plus ajouter de participants." };
  const parsed = participantSchema.safeParse({ name: formData.get("name") ?? "", email: formData.get("email") ?? "" });
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const existing = await participantsOf(s.id);
  if (existing.length >= MAX_PARTICIPANTS) return { error: `${MAX_PARTICIPANTS} participants maximum.` };
  if (existing.some((p) => p.email === parsed.data.email)) return { errors: { email: ["Cette adresse est déjà dans la liste."] } };
  await db().insert(participant).values({ santaId: s.id, ...parsed.data });
  revalidatePath(`/orga/${token}`);
  return { ok: `${parsed.data.name} ajouté(e).` };
}

export async function removeParticipant(token: string, participantId: string): Promise<void> {
  const s = await authorize(token);
  if (s.drawnAt) throw new Error("Tirage déjà fait");
  await db().delete(participant).where(and(eq(participant.id, participantId), eq(participant.santaId, s.id)));
  revalidatePath(`/orga/${token}`);
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- signature required by useActionState
export async function runDraw(token: string, _prev: ActionState): Promise<ActionState> {
  const s = await authorize(token);
  const people = await participantsOf(s.id);
  if (people.length < 3) return { error: "Il faut au moins 3 participants pour lancer le tirage." };

  // Claim the draw atomically so a double click or two tabs cannot draw twice.
  const claimed = await db().update(santa).set({ drawnAt: new Date() }).where(and(eq(santa.id, s.id), isNull(santa.drawnAt))).returning({ id: santa.id });
  if (!claimed.length) return { error: "Le tirage a déjà été lancé." };

  const pairs = drawCycle(people.map((p) => p.id));
  const tokens = new Map(people.map((p) => [p.id, newToken()]));
  try {
    await db().batch([
      db().insert(assignment).values(pairs.map((x) => ({ santaId: s.id, giverId: x.giverId, receiverId: x.receiverId }))),
      ...people.map((p) => db().update(participant).set({ tokenHash: hashToken(tokens.get(p.id)!) }).where(eq(participant.id, p.id))),
    ]);
  } catch (e) {
    await db().update(santa).set({ drawnAt: null }).where(eq(santa.id, s.id));
    console.error("Tirage annulé", e);
    return { error: "Le tirage a échoué, rien n'a été enregistré. Réessaie." };
  }

  const results = await Promise.allSettled(
    people.map(async (p) => {
      await sendMail({ to: p.email, ...mailFor(s, p, tokens.get(p.id)!) });
      await db().update(participant).set({ emailSentAt: new Date() }).where(eq(participant.id, p.id));
    }),
  );
  const failed = results.filter((r) => r.status === "rejected").length;
  results.forEach((r) => r.status === "rejected" && console.error("Mail participant non envoyé", r.reason));
  revalidatePath(`/orga/${token}`);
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
export async function sendReminder(token: string, participantId: string, _prev: ReminderState): Promise<ReminderState> {
  const s = await authorize(token);
  if (!s.drawnAt) return { status: "error", message: "Le tirage n'est pas encore fait." };
  const [p] = await db().select().from(participant).where(and(eq(participant.id, participantId), eq(participant.santaId, s.id))).limit(1);
  if (!p) return { status: "error", message: "Participant introuvable." };

  const playerToken = newToken();
  const url = `${appUrl()}/cadeau/${playerToken}`;
  const content = p.emailSentAt
    ? reminderMail({ santaName: s.name, participantName: p.name, organizerName: s.organizerName, exchangeDate: s.exchangeDate, budget: s.budget, currency: s.currency, url })
    : mailFor(s, p, playerToken);
  await db().update(participant).set({ tokenHash: hashToken(playerToken) }).where(eq(participant.id, p.id));
  try {
    await sendMail({ to: p.email, ...content });
  } catch (e) {
    console.error("Rappel non envoyé", e);
    // Only roll back our own link, in case another send replaced it meanwhile.
    await db().update(participant).set({ tokenHash: p.tokenHash }).where(and(eq(participant.id, p.id), eq(participant.tokenHash, hashToken(playerToken))));
    return { status: "error", message: "L'e-mail n'a pas pu partir. Réessaie dans un instant." };
  }
  await db().update(participant).set({ emailSentAt: new Date() }).where(eq(participant.id, p.id));
  revalidatePath(`/orga/${token}`);
  return { status: "sent", message: p.emailSentAt ? "Rappel envoyé" : "E-mail envoyé" };
}
