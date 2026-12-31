"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/Buttons";
import { areaClass, Field, inputClass, Notice } from "@/components/Field";
import { createSanta, type CreateState } from "./actions";

export function CreateForm({ verifiedEmail }: { verifiedEmail?: string }) {
  const [state, action, pending] = useActionState<CreateState, FormData>(createSanta, {});
  const v = state.values ?? {};
  const e = state.errors ?? {};
  return (
    <form action={action} className="grid gap-10" noValidate>
      <fieldset className="grid gap-5">
        <legend className="mb-5 font-serif text-xl font-semibold text-encre">L’événement</legend>
        <Field label="Nom" name="name" errors={e.name}>
          <input id="name" name="name" defaultValue={v.name} maxLength={80} required placeholder="Noël en famille" className={inputClass} aria-invalid={!!e.name} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Date de l’échange" name="exchangeDate" errors={e.exchangeDate}>
            <input id="exchangeDate" name="exchangeDate" type="date" defaultValue={v.exchangeDate} required className={inputClass} aria-invalid={!!e.exchangeDate} />
          </Field>
          <Field label="Budget par cadeau (€)" name="budget" errors={e.budget}>
            <input id="budget" name="budget" type="number" inputMode="numeric" min={1} max={10000} defaultValue={v.budget ?? "20"} required className={inputClass} aria-invalid={!!e.budget} />
          </Field>
        </div>
        <Field label="Message pour les participants (facultatif)" name="message" errors={e.message}>
          <textarea id="message" name="message" defaultValue={v.message} maxLength={500} rows={3} className={areaClass} placeholder="Rendez-vous chez Mamie à 19 h !" />
        </Field>
      </fieldset>

      <fieldset className="grid gap-5">
        <legend className="mb-5 font-serif text-xl font-semibold text-encre">Toi</legend>
        <Field label="Prénom" name="organizerName" errors={e.organizerName} hint="Les participants le verront dans leur invitation.">
          <input id="organizerName" name="organizerName" defaultValue={v.organizerName} maxLength={60} required autoComplete="given-name" className={inputClass} aria-invalid={!!e.organizerName} />
        </Field>
        {!verifiedEmail && (
          <Field label="Adresse e-mail" name="organizerEmail" errors={e.organizerEmail} hint="Tu y recevras le lien secret de ton tableau de bord.">
            <input id="organizerEmail" name="organizerEmail" type="email" defaultValue={v.organizerEmail} maxLength={200} required autoComplete="email" className={inputClass} aria-invalid={!!e.organizerEmail} />
          </Field>
        )}
        <label className="flex min-h-[3.25rem] cursor-pointer items-center gap-3 rounded-2xl bg-encre/[0.04] px-4 text-encre transition-colors hover:bg-encre/[0.06]">
          <input type="checkbox" name="organizerPlays" defaultChecked className="h-5 w-5 shrink-0 accent-[var(--rouge-noel)]" />
          Je participe aussi au tirage
        </label>
      </fieldset>

      <div className="grid gap-4">
        {state.error && <Notice kind="error">{state.error}</Notice>}
        <SubmitButton pending={pending} className="w-full sm:w-auto sm:justify-self-start">Créer mon Secret Santa</SubmitButton>
      </div>
    </form>
  );
}
