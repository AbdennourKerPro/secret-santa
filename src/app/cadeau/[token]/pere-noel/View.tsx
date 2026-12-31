import { giftAccessPath, type EventAccess } from "@/lib/account/event-access";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ScreenFrame } from "@/components/Frame";
import { MascotIcon } from "@/components/mascots/Mascots";
import { wishlistOf } from "@/lib/queries";
import { ChatPage } from "../ChatPage";
import { loadParticipant, loadThread } from "../data";
import { Thread } from "../Thread";
import { MyList } from "../Wishlists";

export function SantaChatPage({ credential }: { credential: Promise<EventAccess> }) {
  return (
    <ScreenFrame>
      <Suspense fallback={<p className="p-8 text-center text-encre-douce">Chargement…</p>}>
        <SantaChat credential={credential} />
      </Suspense>
    </ScreenFrame>
  );
}

async function SantaChat({ credential }: { credential: Promise<EventAccess> }) {
  const access = await credential;
  const { p, receiver } = await loadParticipant(access, "/pere-noel");
  if (!p.openedAt || !receiver) redirect(giftAccessPath(access)); // open the gift first
  const [messages, myWishlist] = await Promise.all([loadThread(access, p.id, "in"), wishlistOf(p.id)]);

  return (
    <ChatPage
      kicker="Discute avec"
      title="Ton Père Noël secret"
      listLabel="Ma liste"
      messages={
        <Thread
          access={access} role="in" messages={messages} theirLabel="Ton Père Noël secret"
          intro="Ton Père Noël secret peut t'écrire et lire ta liste. Tu peux lui répondre sans savoir qui il est."
          mascot={<MascotIcon kind="santa" size={110} />}
          empty="Rien pour l'instant. Ton Père Noël secret n'a pas encore écrit, mais tu peux lui parler en premier."
        />
      }
      list={<MyList access={access} initial={myWishlist} />}
    />
  );
}
