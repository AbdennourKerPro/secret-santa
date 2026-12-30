"use client";

import type { EventAccess } from "@/lib/account/event-access";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { ImagePlus, Send, X } from "lucide-react";
import { Notice } from "@/components/Field";
import { shrinkImage } from "@/lib/shrink-image";
import { MAX_MESSAGE } from "@/lib/validation";
import { sendMessage } from "./actions";
import { Picture, type ChatImage } from "./Picture";

export type ChatMessage = { id: string; mine: boolean; body: string; when: string; image?: ChatImage };

type Attachment = { file: File; preview: string };

export function Thread({ access, role, messages, theirLabel, intro, empty, mascot }: {
  access: EventAccess; role: "out" | "in"; messages: ChatMessage[]; theirLabel: string;
  intro: string; empty: string; mascot: React.ReactNode;
}) {
  const [body, setBody] = useState("");
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  // Light "live" feel: while the chat is on screen, fetch fresh messages every 20 s.
  useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden) router.refresh();
    }, 20_000);
    return () => clearInterval(t);
  }, [router]);

  // The field grows with the text, up to its max height.
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    if (el.scrollHeight) el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [body]);

  const attach = (file: File | null) => {
    if (attachment) URL.revokeObjectURL(attachment.preview);
    setAttachment(file && { file, preview: URL.createObjectURL(file) });
  };

  const pick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    event.target.value = ""; // so the same photo can be picked again
    if (!picked) return;
    setError(null);
    setPreparing(true);
    try {
      attach(await shrinkImage(picked));
    } catch {
      setError("Impossible de lire cette image. Essaie avec une autre photo.");
    } finally {
      setPreparing(false);
    }
  };

  const canSend = !sending && !preparing && (body.trim() !== "" || attachment !== null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSend) return;
    const data = new FormData();
    data.set("body", body);
    if (attachment) data.set("image", attachment.file);
    setError(null);
    startSending(async () => {
      try {
        const result = await sendMessage(access, role, data);
        if (!result.ok) {
          setError(result.error ?? result.errors?.body?.join(" ") ?? "Message non envoyé.");
          return;
        }
        setBody("");
        attach(null);
        scrollerRef.current?.scrollTo({ top: 0 }); // 0 is the bottom: see flex-col-reverse below
      } catch {
        setError("Message non envoyé. Vérifie ta connexion et réessaie.");
      }
    });
  };

  return (
    <>
      {/* flex-col-reverse makes the browser start at, and stick to, the latest message. */}
      <div ref={scrollerRef} className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overflow-x-hidden overscroll-contain px-4" aria-live="polite">
        <div className="flex min-h-full shrink-0 flex-col py-4">
          <p className="mx-auto max-w-sm text-balance text-center text-xs text-or-pale/65">{intro}</p>
          {messages.length === 0 ? (
            <div className="my-auto flex flex-col items-center gap-3 py-6 text-center">
              {mascot}
              <p className="max-w-xs text-balance text-or-pale/80">{empty}</p>
            </div>
          ) : (
            <ul className="mt-auto grid grid-cols-1 gap-2.5 pt-5">
              {messages.map((m) => (
                <li key={m.id} className={`flex min-w-0 flex-col ${m.mine ? "items-end" : "items-start"}`}>
                  <span className="sr-only">{m.mine ? "Toi" : theirLabel}</span>
                  <div className={`max-w-[82%] overflow-hidden rounded-2xl ${m.mine ? "rounded-br-md bg-rouge" : "rounded-bl-md bg-white/10"}`}>
                    {m.image && <Picture image={m.image} from={m.mine ? "toi" : theirLabel} />}
                    {m.body && <p className="whitespace-pre-wrap px-3.5 py-2 text-neige [overflow-wrap:anywhere]">{m.body}</p>}
                  </div>
                  <span className="mt-1 px-1 text-xs text-or-pale/60">{m.when}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <form onSubmit={submit} className="shrink-0 border-t border-or-pale/15 px-3 py-2.5">
        {error && <div className="px-1 pb-2 text-sm"><Notice kind="error">{error}</Notice></div>}
        {attachment && (
          <div className="relative mb-2.5 ml-1 w-fit">
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview, nothing to optimize */}
            <img src={attachment.preview} alt="Image à envoyer" className="h-20 w-20 rounded-xl object-cover" />
            <button type="button" onClick={() => attach(null)} disabled={sending} aria-label="Retirer l’image" className="absolute -right-3 -top-3 flex h-8 w-8 items-center justify-center rounded-full border border-or-pale/30 bg-nuit text-or-pale">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <input ref={fileRef} type="file" accept="image/*" onChange={pick} hidden aria-label="Choisir une image" />
          <button type="button" onClick={() => fileRef.current?.click()} disabled={sending || preparing} aria-label="Ajouter une image" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-or-pale transition-colors hover:bg-white/10 disabled:opacity-50">
            <ImagePlus size={23} strokeWidth={1.6} aria-hidden="true" className={preparing ? "animate-pulse" : ""} />
          </button>
          <label htmlFor={`msg-${role}`} className="sr-only">Ton message</label>
          <textarea
            ref={textRef} id={`msg-${role}`} rows={1} maxLength={MAX_MESSAGE} value={body} readOnly={sending} onChange={(e) => setBody(e.target.value)}
            placeholder={preparing ? "Préparation de l’image…" : "Ton message…"}
            className="block max-h-32 min-h-11 w-full min-w-0 flex-1 resize-none rounded-[22px] border border-or-pale/30 bg-white/5 px-4 py-2.5 text-base leading-[1.4] text-neige [color-scheme:dark] placeholder:text-or-pale/55 focus:border-or focus:outline-none"
          />
          <button type="submit" disabled={!canSend} aria-label={sending ? "Envoi en cours" : "Envoyer le message"} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-neige text-rouge-profond transition hover:bg-or-pale disabled:opacity-40">
            <Send size={19} aria-hidden="true" className={sending ? "animate-pulse" : ""} />
          </button>
        </div>
      </form>
    </>
  );
}
