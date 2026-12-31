"use client";

import { useState, useSyncExternalStore } from "react";
import { HomeLink } from "@/components/Frame";
import { useVisibleHeight } from "@/components/useVisibleHeight";

const onHash = (update: () => void) => {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
};

/**
 * A conversation that fills the screen like a messaging app: the page itself never scrolls,
 * only the messages (or the list) do, between a fixed header and the bottom menu.
 */
export function ChatPage({ kicker, title, listLabel, messages, list }: {
  kicker: string; title: string; listLabel: string; messages: React.ReactNode; list: React.ReactNode;
}) {
  useVisibleHeight();
  // Links ending in #liste open the list, until a tab is chosen here.
  const linked = useSyncExternalStore(onHash, () => window.location.hash === "#liste", () => false);
  const [chosen, setTab] = useState<"messages" | "list" | null>(null);
  const tab = chosen ?? (linked ? "list" : "messages");
  const tabs = [
    { id: "messages" as const, label: "Messages" },
    { id: "list" as const, label: listLabel },
  ];
  return (
    <main className="mx-auto flex min-h-0 w-full max-w-[720px] flex-1 flex-col">
      <header data-chat-header className="shrink-0 px-4 pt-3 sm:pt-4 short:flex short:items-center short:gap-4 short:pr-14 short:pt-1">
        {/* The right padding leaves room for the snow switch. */}
        <div className="flex items-center gap-5 pr-14 short:min-w-0 short:flex-1 short:pr-0">
          <HomeLink />
          <div className="min-w-0">
            <p className="text-sm text-encre-douce short:hidden">{kicker}</p>
            <h1 className="truncate text-xl leading-tight text-encre sm:text-2xl short:text-lg">{title}</h1>
          </div>
        </div>
        <div role="tablist" aria-label="Contenu" className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-encre/[0.06] p-1 short:mt-0 short:w-60 short:shrink-0">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              onClick={() => setTab(t.id)}
              className={`h-10 rounded-full text-sm font-semibold transition-colors short:h-9 ${tab === t.id ? "bg-encre/[0.09] text-encre" : "text-encre-douce hover:text-encre"}`}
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
