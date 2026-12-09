import { fromLink } from "@/lib/account/event-access";
import { OrganizerPage } from "./OrganizerView";

export const metadata = { title: "Tableau de bord", robots: { index: false } };

export default function Page({ params }: { params: Promise<{ token: string }> }) {
  return <OrganizerPage credential={fromLink(params)} />;
}
