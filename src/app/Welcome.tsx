"use client";

import { useLayoutEffect, useState } from "react";
import { ButtonLink } from "@/components/Buttons";
import { Frame } from "@/components/Frame";
import { SnowGlobe } from "@/components/SnowGlobe";

const SEEN = "santa-welcomed";
const TITLE = "Secret Santa";

/**
 * What a visitor sees before signing in. The globe lands, gets a shake, then the name and the two ways in follow.
 * The full sequence plays once per device: afterwards the page simply fades in (data-welcomed, see globals.css).
 */
export function Welcome() {
  const [shakes, setShakes] = useState(0);

  useLayoutEffect(() => {
    try {
      if (localStorage.getItem(SEEN)) document.documentElement.dataset.welcomed = "";
      else localStorage.setItem(SEEN, "1");
    } catch {} // private browsing: the welcome plays every time
  }, []);

  return (
    <Frame home={false}>
      <main className="mx-auto -mt-10 flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 pb-10 text-center short:mt-0 short:max-w-3xl short:flex-row short:gap-8 short:pb-4 short:text-left">
        <div className="welcome-globe short:shrink-0">
          <button type="button" onClick={() => setShakes(shakes + 1)} aria-label="Secouer la boule à neige"
            className="block rounded-full outline-offset-8 [-webkit-tap-highlight-color:transparent]">
            {/* A new key restarts the shake and its flurry. */}
            <span key={shakes} className={`block ${shakes ? "globe-shake" : ""}`}>
              <SnowGlobe flurry className="w-[min(50vw,220px)] drop-shadow-[0_28px_40px_rgba(158,18,40,0.22)] [@media(max-height:680px)]:w-44 short:w-36" />
            </span>
          </button>
        </div>

        <div className="flex w-full flex-col items-center short:items-start">
          <h1 aria-label={TITLE} className="mt-5 font-serif font-medium italic leading-[0.86] tracking-[-0.03em] text-rouge [font-size:clamp(4.25rem,23vw,7.5rem)] short:mt-0 short:text-7xl">
            {TITLE.split(" ").map((word, w) => (
              <span key={word} aria-hidden="true" className="block">
                {[...word].map((letter, i) => (
                  <span key={i} className="welcome-letter inline-block" style={{ animationDelay: `${1000 + (w * 6 + i) * 50}ms` }}>{letter}</span>
                ))}
              </span>
            ))}
          </h1>
          <p className="welcome-rise mt-6 max-w-[17rem] text-balance text-lg text-encre short:mt-2 short:max-w-sm short:text-base" style={{ animationDelay: "1800ms" }}>
            Le tirage au sort de Noël où personne ne sait qui offre à qui.
          </p>
          <nav aria-label="Commencer" className="welcome-rise mt-8 grid w-full max-w-xs gap-3 short:mt-4 short:max-w-none short:grid-flow-col short:justify-start" style={{ animationDelay: "2100ms" }}>
            <ButtonLink href="/compte/inscription">Créer un compte</ButtonLink>
            <ButtonLink href="/connexion" variant="secondary">Se connecter</ButtonLink>
          </nav>
        </div>
      </main>
    </Frame>
  );
}
