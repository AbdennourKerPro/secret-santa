"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/Buttons";
import { Field, inputClass, Notice } from "@/components/Field";
import { panelClass } from "@/components/Frame";
import { recoverOrganizer } from "./actions";

/** `bare` drops the frame and the title when something around the form already provides them. */
export function RecoveryForm({ bare = false }: { bare?: boolean }) {
  const [state, action, pending] = useActionState(recoverOrganizer, {});
  return (
    <section className={bare ? "" : panelClass} aria-label="Retrouver un événement créé sans compte">
      {!bare && <h2 className="mb-2 font-serif text-xl text-encre">Retrouver un événement créé sans compte</h2>}
      <p className="text-encre-douce">Saisis l’adresse avec laquelle tu l’organisais : tu recevras un lien pour chacun de tes Secret Santa.</p>
      <form action={action} className="mt-5 grid gap-5">
        <Field label="Adresse e-mail" name="recoveryEmail">
          <input id="recoveryEmail" name="recoveryEmail" type="email" required maxLength={200} autoComplete="email" defaultValue={state.email} className={inputClass} />
        </Field>
        {state.error && <Notice kind="error">{state.error}</Notice>}
        {state.ok && <Notice kind="ok">{state.ok}</Notice>}
        <SubmitButton pending={pending} variant="secondary">Recevoir mes liens</SubmitButton>
      </form>
    </section>
  );
}
