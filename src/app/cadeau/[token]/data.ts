import { giftAccessPath, participantAccess, type EventAccess } from "@/lib/account/event-access";
import { notFound } from "next/navigation";
import { giverOf, receiverOf, threadMessages } from "@/lib/queries";
import type { ChatMessage } from "./Message";

const whenFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

export async function loadParticipant(access: EventAccess, suffix = "") {
  const found = await participantAccess(access, suffix);
  const receiver = found.s.drawnAt ? await receiverOf(found.p.id) : null;
  if (found.s.drawnAt && !receiver) notFound();
  return { ...found, receiver };
}

/** "out": with the person I drew (I am the giver). "in": with my secret Santa (I am the receiver). */
export async function loadThread(access: EventAccess, myId: string, side: "out" | "in"): Promise<ChatMessage[]> {
  const giverId = side === "out" ? myId : await giverOf(myId);
  if (!giverId) return [];
  const rows = await threadMessages(giverId);
  const mineIsGiver = side === "out";
  return rows.map((m) => ({
    id: m.id, mine: m.fromGiver === mineIsGiver, body: m.body, when: whenFmt.format(m.createdAt),
    image: m.imageWidth && m.imageHeight
      ? { src: `${giftAccessPath(access)}/image/${m.id}`, width: m.imageWidth, height: m.imageHeight }
      : undefined,
    myReaction: mineIsGiver ? m.giverReaction : m.receiverReaction,
    theirReaction: mineIsGiver ? m.receiverReaction : m.giverReaction,
  }));
}
