"use client";

import { Eye, EyeOff, MailCheck } from "lucide-react";
import { useActionState, useState } from "react";
import { buttonClass, ButtonLink, SubmitButton } from "@/components/Buttons";
import { Field, inputClass, Notice } from "@/components/Field";
import { confirmLink, login, removeAccount, requestLink, type FormState } from "./actions";
import type { Purpose } from "@/lib/account/store";

function Email({ initial, readOnly }: { initial?: string; readOnly?: boolean }) {
  return (
    <Field label="Adresse e-mail" name="email">
      <input id="email" name="email" type="email" defaultValue={initial} readOnly={readOnly}
        autoComplete="username" required maxLength={200} className={inputClass} />
    </Field>
  );
}

function Password({ name = "password", label = "Mot de passe", existing = false, hint }: { name?: string; label?: string; existing?: boolean; hint?: string }) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <Field label={label} name={name} hint={hint}>
      <div className="relative">
        <input id={name} name={name} type={shown ? "text" : "password"} autoComplete={existing ? "current-password" : "new-password"}
          autoCapitalize="none" spellCheck={false}
          required minLength={existing ? undefined : 12} maxLength={1024} className={`${inputClass} pr-14`} />
        <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} aria-label={shown ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          className="absolute inset-y-1 right-1 flex w-11 items-center justify-center rounded-xl text-encre-douce transition-colors hover:bg-encre/[0.06] hover:text-encre">
          <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
        </button>
      </div>
    </Field>
  );
}

type Action = (state: FormState, data: FormData) => Promise<FormState>;

export function LoginForm({ next }: { next: string }) {
  const [state, submit, pending] = useActionState<FormState, FormData>(login.bind(null, next), {});
  return (
    <form action={submit} className="grid gap-5">
      <Email initial={state.email} />
      <Password existing />
      {state.error && <Notice kind="error">{state.error}</Notice>}
      <div className="grid gap-3 pt-1">
        <SubmitButton pending={pending}>Se connecter</SubmitButton>
        <ButtonLink href="/compte/mot-de-passe-oublie" variant="quiet" size="sm" className="justify-self-center">Mot de passe oublié ?</ButtonLink>
      </div>
    </form>
  );
}

export function DeleteForm() {
  const [state, submit, pending] = useActionState<FormState, FormData>(removeAccount, {});
  return (
    <form action={submit} className="grid gap-5">
      <Password existing hint="Pour vérifier que c’est bien toi." />
      {state.error && <Notice kind="error">{state.error}</Notice>}
      <div className="grid gap-3">
        <SubmitButton pending={pending} variant="danger">Supprimer mon compte</SubmitButton>
        <ButtonLink href="/mes-secret-santa" variant="secondary">Garder mon compte</ButtonLink>
      </div>
    </form>
  );
}

/** Asks for an address, then gives way to what to do next. */
export function RequestForm({ mode }: { mode: "create" | "reset" }) {
  const [round, setRound] = useState(0);
  return <RequestRound key={round} action={requestLink.bind(null, mode)} onRestart={() => setRound(round + 1)} />;
}

function RequestRound({ action, onRestart }: { action: Action; onRestart: () => void }) {
  const [state, submit, pending] = useActionState<FormState, FormData>(action, {});
  if (state.notice) {
    return (
      <div role="status" className="grid gap-3 rounded-3xl bg-encre/[0.04] p-6">
        <MailCheck size={30} strokeWidth={1.5} className="text-ambre" aria-hidden="true" />
        <h2 className="text-xl text-encre">Regarde tes e-mails</h2>
        <p className="text-encre-douce">{state.notice}</p>
        <p className="text-encre-douce">Rien reçu après quelques minutes ? Vérifie les indésirables et l’adresse saisie.</p>
        <button type="button" onClick={onRestart} className={buttonClass({ variant: "secondary", className: "mt-2" })}>Utiliser une autre adresse</button>
      </div>
    );
  }
  return (
    <form action={submit} className="grid gap-5">
      <Email />
      {state.error && <Notice kind="error">{state.error}</Notice>}
      <SubmitButton pending={pending}>Recevoir mon lien</SubmitButton>
    </form>
  );
}

export function ConfirmForm({ email, purpose, secret }: { email: string; purpose: Purpose; secret: string }) {
  const [state, submit, pending] = useActionState<FormState, FormData>(confirmLink.bind(null, purpose, secret), {});
  return (
    <form action={submit} className="grid gap-5">
      <Email initial={email} readOnly />
      <Password label="Nouveau mot de passe" hint="Au moins 12 caractères. Une petite phrase marche très bien." />
      <Password name="confirmation" label="Le même, encore une fois" />
      {state.error && <Notice kind="error">{state.error}</Notice>}
      <SubmitButton pending={pending}>Enregistrer et me connecter</SubmitButton>
    </form>
  );
}
