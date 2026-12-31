"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ACCOUNT_TOKEN } from "@/lib/account/config";
import type { Purpose } from "@/lib/account/store";
import { ButtonLink } from "@/components/Buttons";
import { inspectLink } from "./actions";
import { ConfirmForm } from "./Forms";

type Confirmation = { purpose: Purpose; secret: string; email?: string; unavailable?: boolean };

function subscribeToHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function getSecret() {
  return window.location.hash.slice(1);
}

function getServerSecret() {
  return null;
}

export function LinkConfirmation({ purpose }: { purpose: Purpose }) {
  const secret = useSyncExternalStore(subscribeToHash, getSecret, getServerSecret);
  const [confirmation, setConfirmation] = useState<Confirmation>();
  useEffect(() => {
    if (!secret || !ACCOUNT_TOKEN.test(secret)) return;
    let active = true;
    inspectLink(purpose, secret).then(
      (result) => { if (active) setConfirmation({ purpose, secret, email: result?.email }); },
      () => { if (active) setConfirmation({ purpose, secret, unavailable: true }); },
    );
    return () => { active = false; };
  }, [purpose, secret]);
  const malformed = secret !== null && !ACCOUNT_TOKEN.test(secret);
  const link = confirmation?.secret === secret && confirmation.purpose === purpose ? confirmation : undefined;

  return <>
    {malformed && <p role="alert" className="text-encre-douce">Le lien est incomplet ou mal copié. Ouvre le lien depuis ton e-mail.</p>}
    {!malformed && !link && <p role="status" className="text-encre-douce">Vérification du lien…</p>}
    {link && !link.email && !link.unavailable && <p role="alert" className="text-encre-douce">Ce lien a expiré ou a déjà été utilisé.</p>}
    {link?.unavailable && <p role="alert" className="text-encre-douce">Impossible de vérifier le lien. Recharge cette page pour réessayer.</p>}
    {link?.email && <ConfirmForm key={link.secret} email={link.email} purpose={purpose} secret={link.secret} />}
    {(malformed || (link && !link.email)) && <nav aria-label="Accès au compte" className="mt-6 grid gap-3">
      <ButtonLink href={purpose === "reset" ? "/compte/mot-de-passe-oublie" : "/compte/inscription"}>Demander un nouveau lien</ButtonLink>
      <ButtonLink href="/connexion" variant="secondary">Me connecter</ButtonLink>
    </nav>}
    <noscript><p className="mt-4 text-encre-douce">Active JavaScript dans ton navigateur pour vérifier ce lien.</p></noscript>
  </>;
}
