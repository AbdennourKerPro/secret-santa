"use client";

import { useRef } from "react";
import { X } from "lucide-react";

export type ChatImage = { src: string; width: number; height: number };

/** A picture inside a bubble. A tap shows it full screen. */
export function Picture({ image, from }: { image: ChatImage; from: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const alt = `Image envoyée par ${from}`;
  // Private pictures behind the participant's access: they must not go through the public image optimizer.
  /* eslint-disable @next/next/no-img-element */
  return (
    <>
      <button type="button" onClick={() => dialogRef.current?.showModal()} aria-label={`${alt}, agrandir`} className="block">
        <img src={image.src} width={image.width} height={image.height} alt={alt} loading="lazy" className="block h-auto max-h-72 w-auto max-w-full object-cover" />
      </button>
      <dialog
        ref={dialogRef}
        aria-label={alt}
        onClick={() => dialogRef.current?.close()}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-black/90 p-0 backdrop:bg-black/70"
      >
        <div className="flex h-full w-full items-center justify-center p-3">
          <img src={image.src} width={image.width} height={image.height} alt={alt} loading="lazy" className="h-auto max-h-full w-auto max-w-full object-contain" />
        </div>
        <button type="button" aria-label="Fermer l’image" className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-neige">
          <X size={22} aria-hidden="true" />
        </button>
      </dialog>
    </>
  );
  /* eslint-enable @next/next/no-img-element */
}
