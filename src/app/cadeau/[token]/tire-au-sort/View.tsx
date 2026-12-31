import { giftAccessPath, type EventAccess } from "@/lib/account/event-access";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ScreenFrame } from "@/components/Frame";
import { MascotIcon } from "@/components/mascots/Mascots";
import { wishlistOf } from "@/lib/queries";
import { ChatPage } from "../ChatPage";
import { loadParticipant, loadThread } from "../data";
import { Thread } from "../Thread";
import { TheirList } from "../Wishlists";

export function ReceiverChatPage({ credential }: { credential: Promise<EventAccess> }) {
  return (
    <ScreenFrame>
      <Suspense fallback={<p className="p-8 text-center text-encre-douce">Chargement…</p>}>
        <ReceiverChat credential={credential} />
      </Suspense>
    </ScreenFrame>
  );
}

async function ReceiverChat({ credential }: { credential: Promise<EventAccess> }) {
  const access = await credential;
  const { p, receiver } = await loadParticipant(access, "/tire-au-sort");
  if (!p.openedAt || !receiver) redirect(giftAccessPath(access)); // the name stays hidden until the gift is opened
  const [messages, theirWishlist] = await Promise.all([loadThread(access, p.id, "out"), wishlistOf(receiver.id)]);

  return (
    <ChatPage
      kicker="Écris en secret à"
      title={receiver.name}
      listLabel="Sa liste"
      messages={
        <Thread
          access={access} role="out" messages={messages} theirLabel={receiver.name}
          intro={`${receiver.name} te voit comme « son Père Noël secret »\u00a0: il ou elle ne saura pas que c'est toi.`}
          mascot={<MascotIcon kind="elf" size={104} />}
          empty={`Pose une question à ${receiver.name} ou glisse-lui un indice, en restant anonyme.`}
        />
      }
      list={<TheirList name={receiver.name} content={theirWishlist} />}
    />
  );
}
