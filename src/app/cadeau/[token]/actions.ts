"use server";

import { and, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { assignment, db, message, participant, santa, wishlist } from "@/db";
import { appUrl, messageMail, sendMail } from "@/lib/mail";
import { giftAccessPath, participantAccess, type EventAccess } from "@/lib/account/event-access";
import { accountsEnabled, giftPath, UUID } from "@/lib/account/config";
import { isGone } from "@/lib/account/deletion";
import { notifyAccount } from "@/lib/push";
import { giverOf, receiverOf } from "@/lib/queries";
import { jpegSize, MAX_IMAGE_BYTES } from "@/lib/message-image";
import { captionSchema, fieldErrors, MAX_THREAD_IMAGES, MAX_THREAD_MESSAGES, messageSchema, REACTIONS, wishlistSchema, type FieldErrors, type Reaction } from "@/lib/validation";

const MAIL_INTERVAL_MS = 24 * 60 * 60_000;

export type ActionState = { ok?: string; error?: string; errors?: FieldErrors; at?: number };

/**
 * Records the first time a participant opens their gift: the organizer sees "a ouvert son cadeau",
 * and later visits skip the gift-box animation.
 */
export async function markOpened(access: EventAccess): Promise<string | null> {
  const { p, s } = await participantAccess(access);
  if (!s.drawnAt) return null;
  const receiver = await receiverOf(p.id);
  if (!receiver) return null;
  await db()
    .update(participant)
    .set({ openedAt: new Date() })
    .where(and(eq(participant.id, p.id), isNull(participant.openedAt)));
  revalidatePath(giftAccessPath(access), "layout");
  return receiver.name;
}

export async function saveWishlist(access: EventAccess, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { p, s } = await participantAccess(access);
  if (!s.drawnAt || !p.openedAt) return { error: "Ouvre ton cadeau pour accéder à ta liste." };
  const parsed = wishlistSchema.safeParse({ content: formData.get("content") ?? "" });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), at: Date.now() };
  await db()
    .insert(wishlist)
    .values({ participantId: p.id, content: parsed.data.content })
    .onConflictDoUpdate({ target: wishlist.participantId, set: { content: parsed.data.content, updatedAt: new Date() } });
  revalidatePath(giftAccessPath(access), "layout");
  return { ok: "Ta liste est enregistrée. Ton Père Noël secret peut la lire.", at: Date.now() };
}

/**
 * "out": I am the giver and write to the person I drew. "in": I am the receiver and answer my secret Santa.
 * The thread is always keyed by the giver, so the receiver never learns who it is.
 */
export async function sendMessage(access: EventAccess, role: "out" | "in", formData: FormData): Promise<ActionState> {
  const { p, s } = await participantAccess(access);
  if (!s.drawnAt || !p.openedAt || (role !== "out" && role !== "in")) return { error: "Conversation indisponible." };
  const upload = formData.get("image");
  const file = upload instanceof File && upload.size > 0 ? upload : null;
  const parsed = (file ? captionSchema : messageSchema).safeParse({ body: formData.get("body") ?? "" });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), at: Date.now() };

  // The browser already sends a small JPEG: anything else did not come from our form.
  if (file && file.size > MAX_IMAGE_BYTES) return { error: "Cette image est trop lourde.", at: Date.now() };
  const bytes = file && Buffer.from(await file.arrayBuffer());
  const size = bytes && jpegSize(bytes);
  if (bytes && !size) return { error: "Cette image n’a pas pu être lue.", at: Date.now() };

  const fromGiver = role === "out";
  const [a] = await db()
    .select({ giverId: assignment.giverId, receiverId: assignment.receiverId })
    .from(assignment)
    .where(fromGiver ? eq(assignment.giverId, p.id) : eq(assignment.receiverId, p.id))
    .limit(1);
  if (!a) return { error: "Conversation introuvable.", at: Date.now() };

  const [other] = await db()
    .select({ name: participant.name, email: participant.email, accountId: participant.accountId })
    .from(participant)
    .where(eq(participant.id, fromGiver ? a.receiverId : a.giverId))
    .limit(1);
  if (!other || isGone(other)) {
    return { error: fromGiver ? "Cette personne a supprimé son compte : elle ne peut plus te lire." : "Ton Père Noël secret a supprimé son compte et ne peut plus te lire.", at: Date.now() };
  }

  const [{ count, images }] = await db()
    .select({ count: sql<number>`count(*)::int`, images: sql<number>`count(${message.imageWidth})::int` })
    .from(message).where(eq(message.giverId, a.giverId));
  if (count >= MAX_THREAD_MESSAGES) return { error: "Cette conversation est pleine.", at: Date.now() };
  if (bytes && images >= MAX_THREAD_IMAGES) return { error: `Cette conversation contient déjà ${MAX_THREAD_IMAGES} images. Tu peux encore écrire.`, at: Date.now() };

  // At most one notification mail per day and per direction, so a lively chat never floods the inbox.
  const [lastMail] = await db()
    .select({ notifiedAt: message.notifiedAt })
    .from(message)
    .where(and(eq(message.giverId, a.giverId), eq(message.fromGiver, fromGiver), isNotNull(message.notifiedAt)))
    .orderBy(desc(message.notifiedAt))
    .limit(1);
  const shouldMail = !lastMail?.notifiedAt || Date.now() - lastMail.notifiedAt.getTime() >= MAIL_INTERVAL_MS;

  const [saved] = await db()
    .insert(message)
    .values({
      giverId: a.giverId, fromGiver, body: parsed.data.body, notifiedAt: shouldMail ? new Date() : null,
      image: bytes?.toString("base64"), imageWidth: size?.width, imageHeight: size?.height,
    })
    .returning({ id: message.id });

  // The message is saved: the writer does not wait for the notification or the mail.
  after(async () => {
    const path = giftPath(s.id) + (fromGiver ? "/pere-noel" : "/tire-au-sort");
    // Shown on a locked screen: never a name, never the message.
    const notified = await notifyAccount(other.accountId, {
      title: fromGiver ? "Ton Père Noël secret t’a écrit" : "Tu as un nouveau message secret",
      body: s.name, url: path, tag: path,
    });
    if (!shouldMail) return;
    try {
      // The mail only replaces a notification that reached no phone.
      if (!notified) {
        const [ev] = await db().select({ name: santa.name }).from(santa).where(eq(santa.id, s.id)).limit(1);
        await sendMail({ to: other.email, ...messageMail({ santaName: ev?.name ?? s.name, toName: other.name, fromGiver, senderName: p.name,
          url: accountsEnabled() && other.accountId ? appUrl() + path : undefined }) });
        return;
      }
    } catch (err) {
      console.error("Mail de notification non envoyé", err); // the message itself is saved
    }
    // No mail went out: free the daily slot so the next message can send one if needed.
    await db().update(message).set({ notifiedAt: null }).where(eq(message.id, saved.id));
  });
  revalidatePath(giftAccessPath(access), "layout");
  return { ok: "Envoyé.", at: Date.now() };
}

/**
 * Sets, replaces or (null) removes my reaction to a message, mine or theirs.
 * Only a first reaction to the other person's message notifies them, and never by mail.
 */
export async function reactToMessage(access: EventAccess, role: "out" | "in", messageId: string, reaction: Reaction | null): Promise<ActionState> {
  const { p, s } = await participantAccess(access);
  if (!s.drawnAt || !p.openedAt || (role !== "out" && role !== "in")) return { error: "Conversation indisponible." };
  if (typeof messageId !== "string" || !UUID.test(messageId) || (reaction !== null && !REACTIONS.includes(reaction))) return { error: "Réaction impossible." };
  const isGiver = role === "out";
  const giverId = isGiver ? p.id : await giverOf(p.id);
  if (!giverId) return { error: "Conversation introuvable." };
  const target = and(eq(message.id, messageId), eq(message.giverId, giverId));
  const [before] = await db()
    .select({ fromGiver: message.fromGiver, mine: isGiver ? message.giverReaction : message.receiverReaction })
    .from(message).where(target).limit(1);
  if (!before) return { error: "Message introuvable." };
  await db().update(message).set(isGiver ? { giverReaction: reaction } : { receiverReaction: reaction }).where(target);

  if (reaction && !before.mine && before.fromGiver !== isGiver) after(async () => {
    const [other] = await db()
      .select({ accountId: participant.accountId })
      .from(assignment)
      .innerJoin(participant, eq(participant.id, isGiver ? assignment.receiverId : assignment.giverId))
      .where(eq(assignment.giverId, giverId)).limit(1);
    const path = giftPath(s.id) + (isGiver ? "/pere-noel" : "/tire-au-sort");
    // Its own tag: it must not replace the notification of an unread message.
    await notifyAccount(other?.accountId, {
      title: isGiver ? "Ton Père Noël secret a réagi à ton message" : "Quelqu’un a réagi à ton message secret",
      body: s.name, url: path, tag: `${path}#reaction`,
    });
  });
  revalidatePath(giftAccessPath(access), "layout");
  return { ok: "Réaction enregistrée." };
}
