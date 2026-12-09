"use client";

import { useActionState } from "react";
import { Field, inputClass, Notice, SubmitButton } from "@/components/Field";
import { confirmLink, login, requestLink, type FormState } from "./actions";
import type { Purpose } from "@/lib/account/store";

function Email({ initial, readOnly }: { initial?: string; readOnly?: boolean }) {
  return (
    <Field label="Adresse e-mail" name="email">
      <input id="email" name="email" type="email" defaultValue={initial} readOnly={readOnly}
        autoComplete="username" required maxLength={200} className={inputClass} />
    </Field>
  );
}

function Password({ name = "password", label = "Mot de passe", existing = false }: { name?: string; label?: string; existing?: boolean }) {
  return (
    <Field label={label} name={name}>
      <input id={name} name={name} type="password" autoComplete={existing ? "current-password" : "new-password"}
        required minLength={existing ? undefined : 12} maxLength={1024} className={inputClass} />
    </Field>
  );
}

function AccountForm({ action, label, children }: {
  action: (state: FormState, data: FormData) => Promise<FormState>;
  label: string;
  children: (state: FormState) => React.ReactNode;
}) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className="grid gap-5">
      {children(state)}
      {state.error && <Notice kind="error">{state.error}</Notice>}
      {state.notice && <Notice kind="ok">{state.notice}</Notice>}
      <SubmitButton pending={pending} className="w-full">{label}</SubmitButton>
    </form>
  );
}

export function LoginForm({ next }: { next: string }) {
  return <AccountForm action={login.bind(null, next)} label="Se connecter">
    {(state) => <><Email initial={state.email} /><Password existing /></>}
  </AccountForm>;
}

export function RequestForm({ mode }: { mode: "activate" | "reset" | "create" }) {
  return <AccountForm action={requestLink.bind(null, mode)} label="Recevoir un lien">
    {() => <Email />}
  </AccountForm>;
}

export function ConfirmForm({ email, purpose, secret }: { email: string; purpose: Purpose; secret: string }) {
  return <AccountForm action={confirmLink.bind(null, purpose, secret)} label="Enregistrer et me connecter">
    {() => <>
      <Email initial={email} readOnly />
      <Password />
      <p className="-mt-3 text-sm text-or-pale/80">Au moins 12 caractères. Tu peux choisir une phrase de passe.</p>
      <Password name="confirmation" label="Confirmer le mot de passe" />
    </>}
  </AccountForm>;
}
