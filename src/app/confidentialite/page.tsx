import { ChevronRight } from "lucide-react";
import { ButtonLink } from "@/components/Buttons";
import { Frame, PageTitle, surfaceClass } from "@/components/Frame";

export const metadata = { title: "Confidentialité", description: "Ce que le site Secret Santa garde, qui peut le lire et comment l’effacer." };

export default function PrivacyPage() {
  // Not in the code: the repository is public.
  const contact = process.env.CONTACT_EMAIL;
  return (
    <Frame>
      <main className="mx-auto w-full max-w-[640px] flex-1 px-5 pb-8 pt-3">
        <PageTitle lead="Le site ne garde que ce qu’il faut pour organiser les échanges. Pas de publicité, pas de mesure d’audience, aucune donnée vendue.">Confidentialité</PageTitle>
        <div className={`mt-5 divide-y divide-encre/10 overflow-hidden text-encre-douce [&_strong]:text-encre ${surfaceClass}`}>
          <Section title="Qui peut lire quoi">
            <p><strong>L’organisateur</strong> voit les prénoms et adresses des participants, et qui a ouvert son cadeau. Il ne voit ni le tirage, ni les listes, ni les messages.</p>
            <p><strong>Ton Père Noël secret</strong> voit ton prénom et ta liste. Vous vous lisez dans votre conversation, mais le site ne te dit jamais qui il est.</p>
            <p><strong>La personne qui gère le site</strong> a accès à la base de données. Elle peut donc techniquement y lire les tirages, les listes, les messages et les photos. N’y écris rien de confidentiel. Ton mot de passe, lui, n’est lisible par personne.</p>
          </Section>

          <Section title="Ce que le site garde">
            <ul className="grid list-disc gap-2 pl-5 marker:text-ambre">
              <li>Ton prénom et ton adresse e-mail. Si tu as été invité, c’est l’organisateur qui les a saisis.</li>
              <li>Les événements où tu participes, ton tirage, ta liste, tes messages, tes photos et tes réactions. La position GPS des photos est retirée avant l’envoi.</li>
              <li>L’identifiant de notification de ton appareil, si tu actives les notifications.</li>
              <li>Des compteurs contre les abus. Ils utilisent une empreinte de ton adresse e-mail et de ton adresse IP.</li>
            </ul>
            <p>Sur ton appareil, un cookie te garde connecté pendant 30 jours. Le navigateur retient aussi tes réglages et les événements ouverts avec un lien privé.</p>
          </Section>

          <Section title="Les services utilisés">
            <p>Le site est hébergé par <strong>Vercel</strong> et sa base de données par <strong>Neon</strong>, aux États-Unis. Les e-mails partent avec <strong>Resend</strong>, qui garde une trace des envois. Les notifications passent par le service de ton navigateur, par exemple celui d’Apple ou de Google. Elles indiquent le nom de l’événement, mais ni prénom ni message.</p>
          </Section>

          <Section title="Combien de temps">
            <p>Tes données restent tant que ton compte existe. Tu peux le supprimer toi-même à tout moment, depuis « Mon compte ».</p>
            <p>Ton adresse, tes listes, tes messages et tes photos sont alors effacés tout de suite. Les sauvegardes de la base disparaissent en quelques heures. Si un tirage est déjà fait, ta place y devient « Compte supprimé », pour que les autres gardent le leur.</p>
            <p>L’organisateur peut aussi supprimer un événement entier. Le tirage, les listes, les messages et les photos de tous les participants disparaissent avec lui.</p>
            <ButtonLink href="/compte/supprimer" variant="secondary" className="mt-2 w-full sm:w-auto sm:justify-self-start">Supprimer mon compte</ButtonLink>
          </Section>

          <Section title="Tes droits">
            <p>Tu peux demander une copie de tes données, les faire corriger ou les faire effacer, même si tu as participé sans compte.{" "}
              {contact ? <>Écris à <strong className="break-all">{contact}</strong>.</> : "Demande-le à la personne qui t’a invité : elle transmettra à celle qui gère le site."}</p>
            <p>Si la réponse ne te convient pas, tu peux t’adresser à la CNIL, sur cnil.fr.</p>
          </Section>
        </div>
      </main>
    </Frame>
  );
}

/** Folded, so the page fits on a screen and each question is one tap away. Opening one closes the others. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details name="confidentialite" className="group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 transition-colors hover:bg-encre/[0.03] [&::-webkit-details-marker]:hidden">
        <h2 className="text-lg leading-tight text-encre">{title}</h2>
        <ChevronRight size={18} className="shrink-0 text-ambre transition-transform group-open:rotate-90" aria-hidden="true" />
      </summary>
      <div className="grid gap-3 px-5 pb-5 pt-1 leading-relaxed">{children}</div>
    </details>
  );
}
