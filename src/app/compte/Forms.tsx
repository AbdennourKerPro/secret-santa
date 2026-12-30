"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Notice, SubmitButton } from "@/components/Field";
import { confirmLink, login, requestLink, type FormState } from "./actions";
import type { Purpose } from "@/lib/account/store";

const inputClass =
  "block h-[3.25rem] w-full rounded-2xl border border-or-pale/30 bg-white/5 px-4 text-lg text-neige [color-scheme:dark] transition-colors read-only:text-or-pale/75 focus:border-or focus:outline-none focus-visible:outline-none";

function AccountField({ label, name, aside, children }: { label: string; name: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <label htmlFor={name} className="font-semibold text-or-pale">{label}</label>
        {aside}
      </div>
      {children}
    </div>
  );
}

function Email({ initial, readOnly }: { initial?: string; readOnly?: boolean }) {
  return (
    <AccountField label="Adresse e-mail" name="email">
      <input id="email" name="email" type="email" defaultValue={initial} readOnly={readOnly}
        autoComplete="username" required maxLength={200} className={inputClass} />
    </AccountField>
  );
}

function Password({ name = "password", label = "Mot de passe", existing = false }: { name?: string; label?: string; existing?: boolean }) {
  return (
    <AccountField label={label} name={name} aside={existing && <Link href="/compte/mot-de-passe-oublie" className="text-or-pale/80 underline-offset-4 hover:text-neige hover:underline">Mot de passe oublié ?</Link>}>
      <input id={name} name={name} type="password" autoComplete={existing ? "current-password" : "new-password"}
        required minLength={existing ? undefined : 12} maxLength={1024} className={inputClass} />
    </AccountField>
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
