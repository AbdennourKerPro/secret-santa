"use client";

import type { EventAccess } from "@/lib/account/event-access";

import { useEffect, useRef, useState } from "react";
import { Ellipsis, Pencil, Trash2 } from "lucide-react";
import { DeleteForm } from "./DeleteEvent";
import { EditForm } from "./EditEvent";

type Props = {
  access: EventAccess; path: string; name: string; exchangeDate: string; budget: number; message: string;
  drawn: boolean; past: boolean; others: number; children: React.ReactNode;
};

const item = "flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left transition-colors hover:bg-encre/[0.06]";

/**
 * The event's title with what is rarely needed tucked behind one button: changing its details, deleting it.
 * The chosen form opens right under the title.
 */
export function EventOptions({ children, access, path, name, exchangeDate, budget, message, drawn, past, others }: Props) {
  const [menu, setMenu] = useState(false);
  const [form, setForm] = useState<"edit" | "delete" | null>(null);
  const [saved, setSaved] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !box.current?.contains(event.target as Node)) setMenu(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menu]);

  const open = (next: "edit" | "delete") => {
    setSaved(false);
    setMenu(false);
    setForm(next);
  };

  return (
    <>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">{children}</div>
        <div ref={box} className="relative shrink-0">
          <button type="button" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-controls="options-evenement" aria-label="Options de l’événement"
            className={`flex h-11 w-11 items-center justify-center rounded-full text-encre-douce transition-colors hover:bg-encre/[0.09] ${menu ? "bg-encre/[0.09]" : "bg-encre/[0.05]"}`}>
            <Ellipsis size={22} strokeWidth={1.6} aria-hidden="true" />
          </button>
          {menu && (
            <ul id="options-evenement" className="menu-in absolute right-0 top-[3.25rem] z-30 w-64 rounded-3xl border border-encre/10 bg-white p-2 shadow-[0_24px_60px_-12px_rgba(31,36,51,0.22)]">
              <li><button type="button" onClick={() => open("edit")} className={`${item} text-encre`}><Pencil size={18} strokeWidth={1.6} className="shrink-0 text-ambre" aria-hidden="true" />Modifier les infos</button></li>
              <li><button type="button" onClick={() => open("delete")} className={`${item} text-rouge-profond`}><Trash2 size={18} strokeWidth={1.6} className="shrink-0" aria-hidden="true" />Supprimer l’événement</button></li>
            </ul>
          )}
        </div>
      </div>
      {saved && <p role="status" className="mt-4 text-sm font-semibold text-ambre">Informations mises à jour.</p>}
      {/* Each form is mounted on demand, so its typed values and errors start fresh on every opening. */}
      {form === "edit" && <EditForm access={access} name={name} exchangeDate={exchangeDate} budget={budget} message={message} drawn={drawn}
        onClose={(didSave) => { setSaved(didSave); setForm(null); }} />}
      {form === "delete" && <div className="mt-5"><DeleteForm access={access} path={path} drawn={drawn} past={past} others={others} onClose={() => setForm(null)} /></div>}
    </>
  );
}
