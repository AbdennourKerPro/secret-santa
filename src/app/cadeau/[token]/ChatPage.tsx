"use client";

import { useState } from "react";
import { HomeLink } from "@/components/Frame";
import { useVisibleHeight } from "./useVisibleHeight";

/**
 * A conversation that fills the screen like a messaging app: the page itself never scrolls,
 * only the messages (or the list) do, between a fixed header and the bottom menu.
 */
export function ChatPage({ kicker, title, listLabel, messages, list }: {
  kicker: string; title: string; listLabel: string; messages: React.ReactNode; list: React.ReactNode;
}) {
  useVisibleHeight();
  const [tab, setTab] = useState<"messages" | "list">("messages");
  const tabs = [
    { id: "messages" as const, label: "Messages" },
    { id: "list" as const, label: listLabel },
  ];
  return (
    <main className="mx-auto flex min-h-0 w-full max-w-[720px] flex-1 flex-col">
      <header data-chat-header className="shrink-0 px-4 pt-3 sm:pt-4 short:flex short:items-center short:gap-4 short:pr-14 short:pt-1">
        {/* The right padding leaves room for the snow switch. */}
        <div className="flex items-center gap-3 pr-14 short:min-w-0 short:flex-1 short:pr-0">
          <HomeLink />
          <div className="min-w-0">
            <p className="font-script text-base leading-tight text-or short:hidden">{kicker}</p>
            <h1 className="truncate font-display text-2xl font-extralight uppercase leading-tight tracking-tight text-or-pale sm:text-3xl short:text-xl">{title}</h1>
          </div>
        </div>
        <div role="tablist" aria-label="Contenu" className="mt-3 grid grid-cols-2 border-b border-or-pale/20 short:mt-0 short:w-60 short:shrink-0">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              onClick={() => setTab(t.id)}
              className={`-mb-px h-11 border-b-2 text-sm font-semibold transition-colors ${tab === t.id ? "border-or text-neige" : "border-transparent text-or-pale/65 hover:text-or-pale"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {/* Both panels stay mounted, so a draft survives a look at the list. */}
      <div role="tabpanel" id="panel-messages" aria-labelledby="tab-messages" hidden={tab !== "messages"} className={tab === "messages" ? "flex min-h-0 flex-1 flex-col" : ""}>
        {messages}
      </div>
      <div role="tabpanel" id="panel-list" aria-labelledby="tab-list" hidden={tab !== "list"} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5">
        {list}
      </div>
    </main>
  );
}
