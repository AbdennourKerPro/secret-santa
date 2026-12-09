import { fromAccount } from "@/lib/account/event-access";
import { SantaChatPage } from "@/app/cadeau/[token]/pere-noel/View";

export const metadata = { title: "Mon Père Noël secret", robots: { index: false } };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <SantaChatPage credential={fromAccount(params)} />;
}
