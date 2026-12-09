import { fromAccount } from "@/lib/account/event-access";
import { GiftPage } from "@/app/cadeau/[token]/GiftView";

export const metadata = { title: "Ton Secret Santa", robots: { index: false } };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <GiftPage credential={fromAccount(params)} />;
}
