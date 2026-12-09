import { fromAccount } from "@/lib/account/event-access";
import { ReceiverChatPage } from "@/app/cadeau/[token]/tire-au-sort/View";

export const metadata = { title: "Ton tiré au sort", robots: { index: false } };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ReceiverChatPage credential={fromAccount(params)} />;
}
