import { ButtonLink } from "@/components/Buttons";
import { AccountPanel } from "../AccountPanel";

export const metadata = { title: "Compte supprimé", robots: { index: false } };

export default function DeletedPage() {
  return (
    <AccountPanel title="Ton compte est supprimé" lead="Tes données sont effacées du site. Merci d’avoir participé, et joyeuses fêtes !">
      <ButtonLink href="/" variant="secondary" className="w-full">Retour à l’accueil</ButtonLink>
    </AccountPanel>
  );
}
