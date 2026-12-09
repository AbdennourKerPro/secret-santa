import { fromAccount } from "@/lib/account/event-access";
import { ParticipantLayout } from "@/app/cadeau/[token]/ParticipantLayout";



export default function Page({ params, children }: { params: Promise<{ id: string }>; children: React.ReactNode }) {
  return <ParticipantLayout credential={fromAccount(params)}>{children}</ParticipantLayout>;
}
