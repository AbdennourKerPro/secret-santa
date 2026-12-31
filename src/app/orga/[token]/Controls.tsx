"use client";

import type { EventAccess } from "@/lib/account/event-access";

import { useActionState, useState } from "react";
import { BellRing, Check, CircleAlert, LoaderCircle, Plus } from "lucide-react";
import { buttonClass, SubmitButton } from "@/components/Buttons";
import { Field, inputClass, Notice } from "@/components/Field";
import { addParticipant, resendUnsent, runDraw, sendReminder, type ActionState, type ReminderState } from "./actions";

export function AddParticipantForm({ access, main }: { access: EventAccess; main: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(addParticipant.bind(null, access), {});
  const e = state.errors ?? {};
  // Needed to reach the draw, the form stays open. After that it waits behind its button.
  const [open, setOpen] = useState(main);
  if (!open && !main) return (
    <div className="grid gap-3">
      {state.ok && <Notice kind="ok">{state.ok}</Notice>}
      <button type="button" onClick={() => setOpen(true)} className={buttonClass({ variant: "secondary", className: "w-full sm:w-auto sm:justify-self-start" })}>
        <Plus size={19} aria-hidden="true" />Ajouter un participant
      </button>
    </div>
  );
  return (
    <form action={action} className="grid gap-4" noValidate key={state.ok ?? "form"}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Prénom" name="name" errors={e.name}>
          <input id="name" name="name" required maxLength={60} autoComplete="off" className={inputClass} aria-invalid={!!e.name} />
        </Field>
        <Field label="Adresse e-mail" name="email" errors={e.email}>
          <input id="email" name="email" type="email" required maxLength={200} autoComplete="off" className={inputClass} aria-invalid={!!e.email} />
        </Field>
      </div>
      {state.error && <Notice kind="error">{state.error}</Notice>}
      {state.ok && <Notice kind="ok">{state.ok}</Notice>}
      <SubmitButton pending={pending} variant={main ? "primary" : "secondary"} className="w-full sm:w-auto sm:justify-self-start">
        <Plus size={19} aria-hidden="true" />Ajouter
      </SubmitButton>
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
      className="mt-2 grid gap-3"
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
    <form action={action} className="mt-2 grid gap-3">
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
        className={buttonClass({ variant: "quiet", size: "sm" })}
      >
        {pending ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
          : sent ? <Check size={16} aria-hidden="true" />
          : error ? <CircleAlert size={16} aria-hidden="true" />
          : <BellRing size={16} strokeWidth={1.75} aria-hidden="true" />}
        <span>{pending ? "Envoi…" : sent ? "Envoyé" : error ? "Réessayer" : label}</span>
      </button>
      <p aria-live="polite" className={`basis-full pl-14 text-sm empty:hidden ${error ? "font-semibold text-rouge-profond" : "text-ambre"}`}>
        {pending ? null : state.message && (sent ? `${state.message} à ${name}.` : state.message)}
      </p>
    </form>
  );
}
