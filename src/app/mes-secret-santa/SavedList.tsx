"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { CalendarDays, ChevronRight, X } from "lucide-react";
import { MascotIcon } from "@/components/mascots/Mascots";
import { forgetSanta, getSaved, getServerSaved, subscribeSaved } from "@/lib/mySantas";

const fmt = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

export function SavedList() {
  const list = useSyncExternalStore(subscribeSaved, getSaved, getServerSaved);

  if (list.length === 0) {
    return null;
  }

  return (
    <ul aria-label="Ouverts sur cet appareil" className="mb-8 divide-y divide-or-pale/15">
      {list.map((s, i) => (
        <li key={s.path} className="rise-in flex items-stretch" style={{ animationDelay: `${i * 60}ms` }}>
          <Link href={s.path} className="group flex min-w-0 flex-1 items-center gap-4 py-4 pr-2">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-rouge-profond/70 ring-1 ring-or-pale/20">
              <MascotIcon kind={(["santa", "reindeer", "elf"] as const)[i % 3]} size={40} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-serif text-lg text-neige group-hover:text-or">{s.name}</span>
              <span className="flex items-center gap-1 text-sm text-or-pale/75">
                <CalendarDays size={14} aria-hidden="true" />
                {fmt(s.exchangeDate)}
              </span>
            </span>
            <ChevronRight className="text-or transition group-hover:translate-x-1" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={() => forgetSanta(s.path)}
            aria-label={`Retirer ${s.name} de cette liste`}
            className="flex h-11 w-11 shrink-0 items-center justify-center self-center rounded-full bg-white/[0.06] text-or-pale/80 transition-colors hover:bg-white/[0.13] hover:text-neige"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
