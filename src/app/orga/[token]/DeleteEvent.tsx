"use client";

import type { EventAccess } from "@/lib/account/event-access";

import { useActionState, useState } from "react";
import { Trash2 } from "lucide-react";
import { buttonClass, SubmitButton } from "@/components/Buttons";
import { Notice } from "@/components/Field";
import { panelClass } from "@/components/Frame";
import { forgetSanta } from "@/lib/mySantas";
import { deleteEvent, type ActionState } from "./actions";

type Props = { access: EventAccess; path: string; drawn: boolean; past: boolean; others: number };

export function DeleteEvent(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-10 border-t border-or-pale/15 pt-6">
      {open ? <DeleteForm {...props} onClose={() => setOpen(false)} /> : (
        <button type="button" onClick={() => setOpen(true)} className={buttonClass({ variant: "quiet", size: "sm" })}>
          <Trash2 size={15} aria-hidden="true" />Supprimer l’événement
        </button>
      )}
    </div>
  );
}

function DeleteForm({ access, path, drawn, past, others, onClose }: Props & { onClose: () => void }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, form) => {
    const next = await deleteEvent(access, prev, form);
    if (next.ok) {
      forgetSanta(path); // the private link kept on this device leads nowhere now
      window.location.replace("/mes-secret-santa?supprime=1");
    }
    return next;
  }, {});
  return (
    <form action={action} className={`${panelClass} grid gap-5`} aria-labelledby="supprimer">
      <div className="grid gap-2">
        <h2 id="supprimer" className="text-2xl leading-tight text-neige">Supprimer l’événement</h2>
        <p className="text-or-pale/90">
          {drawn ? "Le tirage, les listes, les messages et les photos de tout le monde seront effacés."
            : others > 0 ? "La liste des participants sera effacée et leurs invitations ne serviront plus."
            : "Ses informations seront effacées."} On ne pourra pas revenir en arrière.
        </p>
      </div>
      {(drawn || (!past && others > 0)) && (
        <div className="grid gap-3">
          {!past && others > 0 && <Check name="notify" checked>Prévenir les participants que l’événement est annulé</Check>}
          {drawn && <Check name="understood" required>J’efface l’événement pour tout le monde</Check>}
        </div>
      )}
      {state.error && <Notice kind="error">{state.error}</Notice>}
      <div className="grid gap-3 sm:flex">
        <SubmitButton pending={pending || !!state.ok} variant="danger">Supprimer l’événement</SubmitButton>
        <button type="button" onClick={onClose} className={buttonClass({ variant: "secondary" })}>Garder l’événement</button>
      </div>
    </form>
  );
}

function Check({ name, checked, required, children }: { name: string; checked?: boolean; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-or-pale">
      <input type="checkbox" name={name} defaultChecked={checked} required={required} className="h-6 w-6 shrink-0 accent-[#d4a64a]" />
      <span>{children}</span>
    </label>
  );
}
