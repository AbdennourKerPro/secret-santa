"use client";

import { useOptimistic, useTransition } from "react";
import { SmilePlus } from "lucide-react";
import type { EventAccess } from "@/lib/account/event-access";
import { REACTIONS, type Reaction } from "@/lib/validation";
import { reactToMessage } from "./actions";
import { Picture, type ChatImage } from "./Picture";

export type ChatMessage = {
  id: string; mine: boolean; body: string; when: string; image?: ChatImage;
  myReaction: string | null; theirReaction: string | null;
};

/** The choice opens below its message: never leave it hidden behind the text field. */
const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ block: "nearest" });

/** One bubble with its reactions. data-reactions marks what may be tapped without closing the choice. */
export function Message({ access, role, message: m, theirLabel, choosing, onChoosing, onError }: {
  access: EventAccess; role: "out" | "in"; message: ChatMessage; theirLabel: string;
  choosing: boolean; onChoosing: (open: boolean) => void; onError: (error: string | null) => void;
}) {
  const [, startReacting] = useTransition();
  const [myReaction, showReaction] = useOptimistic(m.myReaction);
  const given = [...new Set([myReaction, m.theirReaction])].filter((r) => r !== null);
  const both = myReaction !== null && myReaction === m.theirReaction;
  const summary = [myReaction && `toi ${myReaction}`, m.theirReaction && `${theirLabel} ${m.theirReaction}`].filter(Boolean).join(", ");

  const react = (picked: Reaction) => {
    const next = picked === myReaction ? null : picked;
    onChoosing(false);
    onError(null);
    startReacting(async () => {
      showReaction(next);
      try {
        const result = await reactToMessage(access, role, m.id, next);
        if (result.error) onError(result.error);
      } catch {
        onError("Réaction non enregistrée. Vérifie ta connexion et réessaie.");
      }
    });
  };

  return (
    <li className={`flex min-w-0 flex-col ${m.mine ? "items-end" : "items-start"}`}>
      <span className="sr-only">{m.mine ? "Toi" : theirLabel}</span>
      <div className={`flex w-full items-center gap-0.5 ${m.mine ? "flex-row-reverse" : ""}`}>
        <div className={`min-w-0 max-w-[82%] overflow-hidden rounded-2xl ${m.mine ? "rounded-br-md bg-rouge" : "rounded-bl-md bg-encre/[0.06]"}`}>
          {m.image && <Picture image={m.image} from={m.mine ? "toi" : theirLabel} />}
          {m.body && <p className={`whitespace-pre-wrap px-3.5 py-2 [overflow-wrap:anywhere] ${m.mine ? "text-white" : "text-encre"}`}>{m.body}</p>}
        </div>
        <button type="button" data-reactions onClick={() => onChoosing(!choosing)} aria-expanded={choosing} aria-label="Réagir à ce message"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-encre/[0.06] hover:text-encre-douce ${choosing ? "text-encre-douce" : "text-encre-douce"}`}>
          <SmilePlus size={18} strokeWidth={1.6} aria-hidden="true" />
        </button>
      </div>
      {choosing && (
        <div ref={reveal} role="group" aria-label="Choisir une réaction" data-reactions className="rise-in mt-1.5 flex scroll-my-2 rounded-full border border-encre/10 bg-fond p-1 shadow-[0_8px_24px_-8px_rgba(31,36,51,0.22)]">
          {REACTIONS.map((r) => (
            <button key={r} type="button" onClick={() => react(r)} aria-pressed={r === myReaction} aria-label={r === myReaction ? `Retirer ${r}` : `Réagir avec ${r}`}
              className={`flex h-11 w-11 items-center justify-center rounded-full text-2xl leading-none transition-colors hover:bg-encre/[0.06] ${r === myReaction ? "bg-encre/[0.09]" : ""}`}>
              {r}
            </button>
          ))}
        </div>
      )}
      <div className={`flex items-center gap-1.5 px-1 ${m.mine ? "flex-row-reverse" : ""}`}>
        {given.length > 0 && (
          <span role="img" aria-label={`Réactions : ${summary}`} className="relative z-10 -mt-1.5 flex h-7 items-center gap-1 rounded-full border border-encre/10 bg-white px-2 text-[0.9375rem] leading-none">
            {given.map((r) => <span key={r}>{r}</span>)}
            {both && <span className="text-xs font-semibold text-encre-douce">2</span>}
          </span>
        )}
        <span className="mt-1 text-xs text-encre-douce">{m.when}</span>
      </div>
    </li>
  );
}
