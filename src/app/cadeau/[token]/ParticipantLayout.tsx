import { giftAccessPath, type EventAccess } from "@/lib/account/event-access";
import { currentAccount } from "@/lib/account/session";
import { Suspense } from "react";
import { BottomNav } from "./BottomNav";
import { loadParticipant } from "./data";
import { RevealProvider } from "./RevealState";

export function ParticipantLayout({ children, credential }: { children: React.ReactNode; credential: Promise<EventAccess> }) {
  return (
    <RevealProvider>
      {children}
      <Suspense fallback={null}>
        <Nav credential={credential} />
      </Suspense>
    </RevealProvider>
  );
}

async function Nav({ credential }: { credential: Promise<EventAccess> }) {
  const access = await credential;
  if (access.kind === "account" && !await currentAccount()) return null;
  const { p, receiver } = await loadParticipant(access);
  if (!receiver || !p.openedAt) return null;
  return <BottomNav base={giftAccessPath(access)} receiverName={receiver.name} openedBefore={!!p.openedAt} />;
}
