import { fromLink } from "@/lib/account/event-access";
import { ParticipantLayout } from "./ParticipantLayout";



export default function Page({ params, children }: { params: Promise<{ token: string }>; children: React.ReactNode }) {
  return <ParticipantLayout credential={fromLink(params)}>{children}</ParticipantLayout>;
}
