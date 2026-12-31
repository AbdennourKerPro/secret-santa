"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Gift, LogIn, LogOut, Menu, Plus, ShieldCheck, Snowflake, UserRound, UserRoundPlus, X } from "lucide-react";
import { logout } from "@/app/compte/actions";
import { useSnow } from "./SnowProvider";

const row = "flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left text-encre transition-colors hover:bg-encre/[0.06]";
const icon = { size: 20, strokeWidth: 1.6, className: "shrink-0 text-rouge", "aria-hidden": true } as const;

const corner = "absolute right-4 top-[calc(var(--vv-top,0px)+env(safe-area-inset-top)+1rem)] z-20 sm:right-7";
const trigger = "ml-auto flex h-11 w-11 items-center justify-center rounded-full text-encre-douce transition-colors hover:bg-encre/[0.09]";

/** Holds the menu's place while the session is being read, so the button does not pop in. */
export function SiteMenuPlaceholder() {
  return (
    <div data-snow-toggle className={corner} aria-hidden="true">
      <span className={`${trigger} bg-white/70`}><Menu size={22} strokeWidth={1.5} /></span>
    </div>
  );
}

/**
 * The one menu of the site, at the top right of every page. It holds what is useful everywhere
 * but not worth a place on each screen: the way home, the account, the snow.
 * data-snow-toggle is the name globals.css knows this corner by.
 */
export function SiteMenu({ email, accounts = false }: { email?: string; accounts?: boolean }) {
  const [open, setOpen] = useState(false);
  const [snow, toggleSnow] = useSnow();
  const box = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // Choosing a page puts the menu away.
  const [seen, setSeen] = useState(pathname);
  if (seen !== pathname) {
    setSeen(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const links = email ? [
    { href: "/mes-secret-santa", label: "Mes Secret Santa", Icon: Gift },
    { href: "/nouveau", label: "Organiser un Secret Santa", Icon: Plus },
    { href: "/mon-compte", label: "Mon compte", Icon: UserRound },
  ] : accounts ? [
    { href: "/connexion", label: "Se connecter", Icon: LogIn },
    { href: "/compte/inscription", label: "Créer un compte", Icon: UserRoundPlus },
    { href: "/confidentialite", label: "Confidentialité", Icon: ShieldCheck },
  ] : [
    { href: "/mes-secret-santa", label: "Mes Secret Santa", Icon: Gift },
    { href: "/nouveau", label: "Organiser un Secret Santa", Icon: Plus },
  ];

  return (
    <div ref={box} data-snow-toggle className={corner}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="menu-du-site" aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
        className={`${trigger} ${open ? "bg-encre/[0.09]" : "bg-white/70"}`}>
        {open ? <X size={22} strokeWidth={1.5} aria-hidden="true" /> : <Menu size={22} strokeWidth={1.5} aria-hidden="true" />}
      </button>
      {open && (
        <nav id="menu-du-site" aria-label="Menu du site"
          className="menu-in absolute right-0 top-[3.25rem] w-[min(19rem,calc(100vw-2rem))] rounded-3xl border border-encre/10 bg-white p-2 shadow-[0_24px_60px_-12px_rgba(31,36,51,0.22)]">
          {email && <p className="truncate px-3 pb-2 pt-2.5 text-sm text-encre-douce">{email}</p>}
          <ul>
            {links.map(({ href, label, Icon }) => (
              <li key={href}>
                <Link href={href} aria-current={pathname === href ? "page" : undefined} className={`${row} aria-[current=page]:bg-encre/[0.05]`}>
                  <Icon {...icon} />{label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mx-3 my-2 h-px bg-encre/10" />
          <button type="button" role="switch" aria-checked={snow} onClick={toggleSnow} className={row}>
            <Snowflake {...icon} />
            <span className="flex-1">Neige</span>
            <span aria-hidden="true" className={`flex h-7 w-12 items-center rounded-full p-0.5 transition-colors ${snow ? "bg-rouge" : "bg-encre/15"}`}>
              <span className={`h-6 w-6 rounded-full bg-white shadow-sm transition-transform ${snow ? "translate-x-5" : ""}`} />
            </span>
          </button>
          {email && (
            <form action={logout}>
              <button className={row}><LogOut {...icon} />Se déconnecter</button>
            </form>
          )}
        </nav>
      )}
    </div>
  );
}
