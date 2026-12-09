import { fromAccount } from "@/lib/account/event-access";
import { OrganizerPage } from "@/app/orga/[token]/OrganizerView";

export const metadata = { title: "Tableau de bord", robots: { index: false } };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <OrganizerPage credential={fromAccount(params)} />;
}
