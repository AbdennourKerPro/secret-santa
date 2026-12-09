import { fromLink } from "@/lib/account/event-access";
import { SantaChatPage } from "./View";

export const metadata = { title: "Mon Père Noël secret", robots: { index: false } };

export default function Page({ params }: { params: Promise<{ token: string }> }) {
  return <SantaChatPage credential={fromLink(params)} />;
}
