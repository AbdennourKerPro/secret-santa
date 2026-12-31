"use client";

import type { EventAccess } from "@/lib/account/event-access";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useState } from "react";
import { ButtonLink, buttonClass } from "@/components/Buttons";
import { MascotIcon } from "@/components/mascots/Mascots";
import { markOpened } from "./actions";
import { useReveal } from "./RevealState";

/**
 * The gift box that opens on the participant's very first visit. Once the server has recorded
 * opened_at, later visits go straight to the name, without the box.
 */
export function Reveal({ access, base, initialReceiver, gone }: { access: EventAccess; base: string; initialReceiver: string | null; gone: boolean }) {
  // Initial state only: when the server re-renders after the first opening, the animation keeps going.
  const [receiverName, setReceiverName] = useState(initialReceiver);
  const [animated] = useState(!initialReceiver);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const { setRevealed } = useReveal();
  const reduce = useReducedMotion();
  const dur = reduce || !animated ? 0.2 : 1.2;

  const unwrap = async () => {
    setPending(true);
    setError(false);
    try {
      const name = await markOpened(access);
      if (!name) {
        setError(true);
        return;
      }
      setReceiverName(name);
      setRevealed(true);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className={`flex w-full flex-col items-center justify-center text-center py-8 ${animated ? "min-h-[360px]" : ""}`}>
      <AnimatePresence mode="wait">
        {!receiverName ? (
          <motion.button
            key="box"
            type="button"
            onClick={unwrap}
            disabled={pending}
            exit={{ opacity: 0, transition: { duration: reduce ? 0.15 : 0.5, delay: reduce ? 0 : 0.7 } }}
            className="group flex flex-col items-center gap-5"
            aria-label="Ouvre ton cadeau pour découvrir ton destinataire"
          >
            <span className="relative block h-36 w-44" aria-hidden="true">
              <motion.span
                className="absolute inset-x-[-6px] top-0 z-10 block h-10 rounded-md bg-rouge shadow-md"
                exit={reduce ? undefined : { y: -48, rotate: -8, transition: { duration: dur * 0.6 } }}
              >
                <span className="absolute inset-y-0 left-1/2 w-6 -translate-x-1/2 bg-or" />
              </motion.span>
              <span className="absolute inset-x-0 bottom-0 top-10 block rounded-b-md bg-rouge-profond ring-1 ring-or/40">
                <span className="absolute inset-y-0 left-1/2 w-6 -translate-x-1/2 bg-or" />
              </span>
              <span className="absolute -top-7 left-1/2 block h-8 w-16 -translate-x-1/2">
                <span className="absolute left-0 top-1 h-6 w-8 rotate-[-18deg] rounded-full border-4 border-or" />
                <span className="absolute right-0 top-1 h-6 w-8 rotate-[18deg] rounded-full border-4 border-or" />
              </span>
            </span>
            <span className={buttonClass({ className: "min-h-14 px-8 text-lg group-hover:bg-or-pale" })}>{pending ? "Ouverture…" : "Ouvre ton cadeau"}</span>
          </motion.button>
        ) : (
          <motion.div
            key="name"
            initial={{ opacity: 0, scale: reduce || !animated ? 1 : 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: dur * 0.6, delay: reduce || !animated ? 0 : 0.3 }}
            aria-live="polite"
          >
            <p className="font-script text-3xl text-or">Tu offres un cadeau à</p>
            <p className="mt-1 break-words font-display text-6xl font-extralight uppercase text-neige [text-shadow:0_0_40px_rgba(255,80,100,0.5)] sm:text-8xl">{receiverName}</p>
            <div className="mt-4 flex items-end justify-center gap-2" aria-hidden="true">
              <MascotIcon kind="reindeer" size={64} />
              <MascotIcon kind="santa" size={84} />
              <MascotIcon kind="elf" size={64} />
            </div>
            <p className="mx-auto mt-3 max-w-sm text-balance text-or-pale">{gone ? "Cette personne ne participe plus. Vois avec l’organisateur ce que devient ton cadeau." : "Chut, c’est un secret !"}</p>
            <div className="mt-7 grid gap-3 sm:flex sm:justify-center">
              {!gone && <ButtonLink href={`${base}/tire-au-sort`} className="[overflow-wrap:anywhere]">Écrire à {receiverName}</ButtonLink>}
              <ButtonLink href={`${base}/pere-noel#liste`} variant="secondary">Remplir ma liste</ButtonLink>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {error && <p role="alert" className="mt-4 text-or-pale">Impossible d’ouvrir le cadeau. Réessaie dans un instant.</p>}
    </div>
  );
}
