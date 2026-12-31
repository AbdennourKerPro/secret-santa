"use client";

import type { EventAccess } from "@/lib/account/event-access";

import { useActionState, useState } from "react";
import { Pencil } from "lucide-react";
import { buttonClass, SubmitButton } from "@/components/Buttons";
import { areaClass, Field, inputClass, Notice } from "@/components/Field";
import { panelClass } from "@/components/Frame";
import { updateEvent, type ActionState } from "./actions";

type Props = { access: EventAccess; name: string; exchangeDate: string; budget: number; message: string; drawn: boolean };

export function EditEvent(props: Props) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  if (!open) {
    return (
      <div className="mt-5">
        <button type="button" onClick={() => { setSaved(false); setOpen(true); }} className={buttonClass({ variant: "quiet", size: "sm" })}>
          <Pencil size={14} aria-hidden="true" />Modifier les infos
        </button>
        {saved && <p role="status" className="mt-2 text-sm font-semibold text-or">Informations mises à jour.</p>}
      </div>
    );
  }
  // The form is its own component so its state (typed values, errors) starts fresh on every opening.
  return <EditForm {...props} onClose={(didSave) => { setSaved(didSave); setOpen(false); }} />;
}

function EditForm({ access, name, exchangeDate, budget, message, drawn, onClose }: Props & { onClose: (saved: boolean) => void }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => {
    const next = await updateEvent(access, prev, fd);
    if (next.ok) onClose(true);
    return next;
  }, {});
  const e = state.errors ?? {};
  const v = state.values ?? {};

  return (
    <form action={action} className={`${panelClass} mt-5 grid gap-5`} noValidate>
      <Field label="Nom de l'événement" name="edit-name" errors={e.name}>
        <input id="edit-name" name="name" defaultValue={v.name ?? name} maxLength={80} required className={inputClass} aria-invalid={!!e.name} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Date de l'échange" name="edit-date" errors={e.exchangeDate}>
          <input id="edit-date" name="exchangeDate" type="date" defaultValue={v.exchangeDate ?? exchangeDate} required className={inputClass} aria-invalid={!!e.exchangeDate} />
        </Field>
        <Field label="Budget par cadeau (€)" name="edit-budget" errors={e.budget}>
          <input id="edit-budget" name="budget" type="number" inputMode="numeric" min={1} max={10000} defaultValue={v.budget ?? budget} required className={inputClass} aria-invalid={!!e.budget} />
        </Field>
      </div>
      <Field label="Message pour les participants" name="edit-message" errors={e.message}>
        <textarea id="edit-message" name="message" defaultValue={v.message ?? message} maxLength={500} rows={3} className={areaClass} />
      </Field>
      {drawn && <p className="text-sm text-or-pale/80">Les participants verront les nouvelles infos sur leur page. Les e-mails déjà envoyés ne changent pas : préviens-les si la date ou le budget bouge.</p>}
      {state.error && <Notice kind="error">{state.error}</Notice>}
      <div className="flex flex-wrap gap-3">
        <SubmitButton pending={pending}>Enregistrer</SubmitButton>
        <button type="button" onClick={() => onClose(false)} className={buttonClass({ variant: "quiet" })}>Annuler</button>
      </div>
    </form>
  );
}
