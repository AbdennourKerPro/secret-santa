import { notFound } from "next/navigation";
import { UUID } from "@/lib/account/config";
import { participantAccess, type EventAccess } from "@/lib/account/event-access";
import { messageImage } from "@/lib/queries";

/** Serves a chat picture to the two people of its conversation, and to nobody else. */
export async function imageResponse(credential: Promise<EventAccess>, params: Promise<{ image: string }>) {
  const [access, { image }] = await Promise.all([credential, params]);
  if (!UUID.test(image)) notFound();
  const { p, s } = await participantAccess(access);
  if (!s.drawnAt || !p.openedAt) notFound();
  const data = await messageImage(image, p.id);
  if (!data) notFound();
  return new Response(Buffer.from(data, "base64"), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=86400, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
