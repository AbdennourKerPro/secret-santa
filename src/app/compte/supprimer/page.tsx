import { redirect } from "next/navigation";
import { Suspense } from "react";
import { deletionPreview } from "@/lib/account/deletion";
import { currentAccount } from "@/lib/account/session";
import { AccountPanel } from "../AccountPanel";
import { DeleteForm } from "../Forms";

export const metadata = { title: "Supprimer mon compte", robots: { index: false } };

export default function DeletePage() {
  return (
    <AccountPanel title="Supprimer mon compte" lead="Ton adresse, tes listes, tes messages et tes photos seront effacés. On ne pourra pas revenir en arrière.">
      <Suspense fallback={<p className="text-encre-douce">Chargement…</p>}><Consequences /></Suspense>
    </AccountPanel>
  );
}

const list = new Intl.ListFormat("fr", { type: "conjunction" });
const quoted = (names: string[]) => list.format(names.map((name) => `«\u00a0${name}\u00a0»`));

async function Consequences() {
  const owner = await currentAccount();
  if (!owner) redirect("/connexion");
  const { deleted, orphaned, giving } = await deletionPreview(owner);
  const effects = [
    deleted.length > 0 && { title: deleted.length > 1 ? "Ces événements disparaîtront" : "Cet événement disparaîtra", names: deleted,
      text: "Tu l’organises et le tirage n’est pas fait. Les participants n’y auront plus accès." },
    giving.length > 0 && { title: "Quelqu’un attend un cadeau de toi", names: giving,
      text: "L’échange n’a pas encore eu lieu. Offre quand même ton cadeau, ou préviens les autres avant de partir." },
    orphaned.length > 0 && { title: orphaned.length > 1 ? "Ces événements continueront sans toi" : "Cet événement continuera sans toi", names: orphaned,
      text: "Le tirage est fait, donc les participants le gardent. Plus personne ne pourra modifier les infos ni envoyer de rappel. Pour tout effacer, supprime d’abord l’événement depuis sa page « Organiser »." },
  ].filter((effect) => effect !== false);

  return (
    <>
      {effects.length > 0 && (
        <ul className="mb-8 grid gap-6">
          {effects.map(({ title, names, text }) => (
            <li key={title}>
              <h2 className="text-xl leading-tight text-encre">{title}</h2>
              <p className="mt-2 break-words font-semibold text-encre-douce">{quoted(names)}</p>
              <p className="mt-1 text-encre-douce">{text}</p>
            </li>
          ))}
        </ul>
      )}
      <DeleteForm />
    </>
  );
}
