"use client";

import { Bell, BellRing, Download, Share } from "lucide-react";
import { useEffect, useState } from "react";
import { buttonClass } from "@/components/Buttons";
import { Notice } from "@/components/Field";
import { panelClass } from "@/components/Frame";
import { disableNotifications, enableNotifications, testNotification } from "./notifications";

type Status = "hidden" | "iphone" | "off" | "on" | "blocked";
type InstallPrompt = Event & { prompt: () => Promise<unknown> };

/** Remembers which account enabled this phone, so that nobody else signing in on it is subscribed silently. */
const OWNER = "notifications-owner";

const installed = () => matchMedia("(display-mode: standalone)").matches || "standalone" in navigator && !!navigator.standalone;
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;

async function readStatus(ownerId: string): Promise<Status> {
  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
    return isApple() && !installed() ? "iphone" : "hidden"; // iPhones only allow notifications in the installed app
  }
  if (Notification.permission === "denied") return "blocked";
  const registration = await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
  const current = await registration.pushManager.getSubscription();
  // After signing in again, link this phone to the new session without asking twice.
  if (current && localStorage.getItem(OWNER) === ownerId && await enableNotifications(current.toJSON())) return "on";
  return "off";
}

async function subscribe(publicKey: string, ownerId: string): Promise<Status> {
  const permission = await Notification.requestPermission(); // first: browsers require it right after the tap
  if (permission !== "granted") return permission === "denied" ? "blocked" : "off";
  await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
  const { pushManager } = await navigator.serviceWorker.ready;
  await (await pushManager.getSubscription())?.unsubscribe(); // it may belong to another account or an old key
  const created = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
  if (!await enableNotifications(created.toJSON())) {
    await created.unsubscribe();
    throw new Error("Abonnement refusé");
  }
  localStorage.setItem(OWNER, ownerId);
  return "on";
}

async function unsubscribe(): Promise<Status> {
  localStorage.removeItem(OWNER);
  await disableNotifications();
  const registration = await navigator.serviceWorker.getRegistration();
  await (await registration?.pushManager.getSubscription())?.unsubscribe();
  return "off";
}

export function NotificationPanel({ ownerId, publicKey }: { ownerId: string; publicKey: string }) {
  const [status, setStatus] = useState<Status>("hidden");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string }>();
  const [install, setInstall] = useState<InstallPrompt>();
  const [needsMenu, setNeedsMenu] = useState(false);

  useEffect(() => {
    let active = true;
    readStatus(ownerId).then((next) => {
      if (!active) return;
      setStatus(next);
      setNeedsMenu(/Android/.test(navigator.userAgent) && !installed());
    }, () => {}); // private browsing, for instance: the panel stays hidden
    const offer = (event: Event) => {
      event.preventDefault();
      setInstall(event as InstallPrompt);
    };
    const done = () => { setInstall(undefined); setNeedsMenu(false); };
    addEventListener("beforeinstallprompt", offer);
    addEventListener("appinstalled", done);
    return () => {
      active = false;
      removeEventListener("beforeinstallprompt", offer);
      removeEventListener("appinstalled", done);
    };
  }, [ownerId]);

  async function run(work: () => Promise<Status | void>, failure: string) {
    setBusy(true);
    setNotice(undefined);
    try {
      const next = await work();
      if (next) setStatus(next);
    } catch {
      setNotice({ kind: "error", text: failure });
    } finally {
      setBusy(false);
    }
  }

  if (status === "hidden") return null;
  const on = status === "on";
  const Icon = on ? BellRing : Bell;

  return (
    <section aria-labelledby="notifications-title" className={`${panelClass} mt-10`}>
      <h2 id="notifications-title" className="flex items-center gap-3 text-xl text-neige">
        <Icon size={22} strokeWidth={1.5} className="shrink-0 text-or" aria-hidden="true" />
        {on ? "Notifications activées" : "Reçois une notification à chaque message"}
      </h2>

      {status === "iphone" && <>
        <p className="mt-2 text-or-pale/85">Sur iPhone, installe d’abord l’appli :</p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-or-pale/90 marker:text-or">
          <li>Dans Safari, touche <span className="whitespace-nowrap font-semibold text-neige"><Share size={16} className="mr-1 inline align-[-2px]" aria-hidden="true" />Partager</span>.</li>
          <li>Choisis <span className="font-semibold text-neige">Sur l’écran d’accueil</span>.</li>
          <li>Ouvre l’appli Secret Santa, connecte-toi, puis active les notifications ici.</li>
        </ol>
      </>}

      {status === "blocked" && <p className="mt-2 text-or-pale/85">
        Les notifications sont bloquées pour ce site. Autorise-les dans les réglages de ton téléphone ou du navigateur, puis recharge la page.
      </p>}

      {status === "off" && <>
        <p className="mt-2 text-or-pale/85">Tu es aussi prévenu au moment du tirage. Rien de secret ne s’affiche : ni nom, ni message.</p>
        <button type="button" disabled={busy} className={buttonClass({ variant: "secondary", className: "mt-5 w-full sm:w-auto" })}
          onClick={() => run(() => subscribe(publicKey, ownerId), "L’activation n’a pas marché. Réessaie dans un instant.")}>
          {busy ? "Un instant…" : "Activer les notifications"}
        </button>
      </>}

      {on && <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" disabled={busy} className={buttonClass({ variant: "quiet", size: "sm" })} onClick={() => run(async () => {
          if (!await testNotification()) throw new Error("Test non envoyé");
          setNotice({ kind: "ok", text: "Notification envoyée. Elle arrive dans quelques secondes." });
        }, "Le test n’est pas parti. Désactive puis réactive les notifications.")}>Faire un test</button>
        <button type="button" disabled={busy} className={buttonClass({ variant: "quiet", size: "sm" })}
          onClick={() => run(unsubscribe, "La désactivation n’a pas marché. Réessaie dans un instant.")}>Désactiver</button>
      </div>}

      {install ? (
        <button type="button" className={buttonClass({ variant: "secondary", className: "mt-3 w-full sm:w-auto" })} onClick={() => { install.prompt(); setInstall(undefined); }}>
          <Download size={20} aria-hidden="true" />Installer l’appli
        </button>
      ) : needsMenu && status !== "iphone" && (
        <p className="mt-3 text-sm text-or-pale/75">Pour l’avoir comme une appli : menu ⋮ du navigateur, puis « Ajouter à l’écran d’accueil ».</p>
      )}

      {notice && <div className="mt-3"><Notice kind={notice.kind}>{notice.text}</Notice></div>}
    </section>
  );
}
