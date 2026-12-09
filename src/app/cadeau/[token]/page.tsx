import { fromLink } from "@/lib/account/event-access";
import { GiftPage } from "./GiftView";

export const metadata = { title: "Ton Secret Santa", robots: { index: false } };

export default function Page({ params }: { params: Promise<{ token: string }> }) {
  return <GiftPage credential={fromLink(params)} />;
}
