import { fromLink } from "@/lib/account/event-access";
import { ReceiverChatPage } from "./View";

export const metadata = { title: "Ton tiré au sort", robots: { index: false } };

export default function Page({ params }: { params: Promise<{ token: string }> }) {
  return <ReceiverChatPage credential={fromLink(params)} />;
}
