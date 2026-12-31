"use client";

import type { EventAccess } from "@/lib/account/event-access";

import { useActionState } from "react";
import { SubmitButton } from "@/components/Buttons";
import { areaClass, Notice } from "@/components/Field";
import { saveWishlist, type ActionState } from "./actions";

export function MyList({ access, initial }: { access: EventAccess; initial: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveWishlist.bind(null, access), {});
  return (
    <form action={action} className="grid gap-3">
      <p className="text-encre-douce">Écris ta lettre au Père Noël. Seul ton Père Noël secret pourra la lire.</p>
      <label htmlFor="wishlist" className="sr-only">Ma liste au Père Noël</label>
      <textarea id="wishlist" name="content" rows={9} defaultValue={initial} placeholder="Un livre de cuisine, des chaussettes rigolotes, du chocolat noir…" className={`${areaClass} [field-sizing:content] min-h-60`} />
      {state.errors?.content && <Notice kind="error">{state.errors.content.join(" ")}</Notice>}
      {state.error && <Notice kind="error">{state.error}</Notice>}
      {state.ok && <Notice kind="ok">{state.ok}</Notice>}
      <SubmitButton pending={pending} className="w-full sm:w-auto sm:justify-self-start">Enregistrer ma liste</SubmitButton>
    </form>
  );
}

export function TheirList({ name, content }: { name: string; content: string }) {
  return (
    <div className="grid gap-3">
      <p className="text-encre-douce">La liste de <strong className="text-encre">{name}</strong>, pour t&rsquo;inspirer.</p>
      {content ? (
        <p className="whitespace-pre-wrap rounded-2xl [overflow-wrap:anywhere] bg-encre/[0.04] p-5 text-encre">{content}</p>
      ) : (
        <p className="rounded-2xl bg-encre/[0.04] p-5 text-encre-douce">
          {name} n&rsquo;a pas encore écrit sa liste. Tu peux lui glisser un mot dans Messages.
        </p>
      )}
    </div>
  );
}
