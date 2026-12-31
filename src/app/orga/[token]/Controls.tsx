"use client";

import type { EventAccess } from "@/lib/account/event-access";

import { useActionState } from "react";
import { BellRing, Check, CircleAlert, LoaderCircle, Plus } from "lucide-react";
import { inputClass, Notice, SubmitButton } from "@/components/Field";
import { addParticipant, resendUnsent, runDraw, sendReminder, type ActionState, type ReminderState } from "./actions";

export function AddParticipantForm({ access }: { access: EventAccess }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(addParticipant.bind(null, access), {});
  const e = state.errors ?? {};
  return (
    <form action={action} className="grid gap-3" noValidate key={state.ok ?? "form"}>
      <div className="flex items-end gap-3">
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="name" className="sr-only">Prénom</label>
            <input id="name" name="name" required maxLength={60} placeholder="Prénom" className={inputClass} aria-invalid={!!e.name} />
          </div>
          <div>
            <label htmlFor="email" className="sr-only">E-mail</label>
            <input id="email" name="email" type="email" required maxLength={200} placeholder="E-mail" className={inputClass} aria-invalid={!!e.email} />
          </div>
        </div>
        <button
          type="submit"
          disabled={pending}
          aria-label="Ajouter ce participant"
          className="mb-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-neige text-rouge-profond transition hover:-translate-y-0.5 hover:bg-or-pale disabled:opacity-60"
        >
          <Plus size={22} aria-hidden="true" />
        </button>
      </div>
      {(e.name || e.email) && <Notice kind="error">{[...(e.name ?? []), ...(e.email ?? [])].join(" ")}</Notice>}
      {state.error && <Notice kind="error">{state.error}</Notice>}
      {state.ok && <Notice kind="ok">{state.ok}</Notice>}
    </form>
  );
}

export function DrawButton({ access, count }: { access: EventAccess; count: number }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(runDraw.bind(null, access), {});
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm(`Lancer le tirage avec ${count} participants ? Il sera définitif et chacun recevra son e-mail.`)) ev.preventDefault();
      }}
      className="grid justify-items-center gap-3"
    >
      {state.error && <Notice kind="error">{state.error}</Notice>}
      <SubmitButton pending={pending}>Lancer le tirage</SubmitButton>
    </form>
  );
}

/** Shown when some draw mails did not leave: one tap instead of one per person. */
export function ResendAllButton({ access, count }: { access: EventAccess; count: number }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(resendUnsent.bind(null, access), {});
  return (
    <form action={action} className="mt-4 grid justify-items-center gap-3">
      {state.error && <Notice kind="error">{state.error}</Notice>}
      <SubmitButton pending={pending}>{count > 1 ? `Renvoyer les ${count} e-mails` : "Renvoyer l’e-mail"}</SubmitButton>
    </form>
  );
}

/** One per participant once the draw is done: mails them their access link again, with live feedback. */
export function ReminderButton({ access, participantId, name, failed }: { access: EventAccess; participantId: string; name: string; failed: boolean }) {
  const [state, action, pending] = useActionState<ReminderState, FormData>(sendReminder.bind(null, access, participantId), {});
  const sent = !pending && state.status === "sent";
  const error = !pending && state.status === "error";
  const label = failed ? "Renvoyer" : "Rappel";
  return (
    <form action={action} className="contents">
      <button
        type="submit"
        disabled={pending}
        aria-label={pending ? `Envoi en cours à ${name}` : `${failed ? "Renvoyer l'e-mail" : "Envoyer un rappel"} à ${name}`}
        title={failed ? "Renvoyer l'e-mail du tirage" : "Renvoyer par e-mail le lien d'accès à son espace"}
        className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition hover:-translate-y-0.5 active:translate-y-px disabled:translate-y-0 disabled:cursor-wait ${
          sent ? "border-or/60 bg-or/15 text-or"
          : error ? "border-[#ffb3bd]/60 text-[#ffb3bd] hover:bg-[#ffb3bd]/10"
          : "border-or-pale/40 text-or-pale hover:border-or-pale hover:bg-white/10 hover:text-neige"
        }`}
      >
        {pending ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
          : sent ? <Check size={16} aria-hidden="true" />
          : error ? <CircleAlert size={16} aria-hidden="true" />
          : <BellRing size={16} strokeWidth={1.75} aria-hidden="true" />}
        <span>{pending ? "Envoi…" : sent ? "Envoyé" : error ? "Réessayer" : label}</span>
      </button>
      <p aria-live="polite" className={`basis-full pl-[52px] text-sm empty:hidden ${error ? "font-semibold text-[#ffb3bd]" : "text-or"}`}>
        {pending ? null : state.message && (sent ? `${state.message} à ${name}.` : state.message)}
      </p>
    </form>
  );
}
