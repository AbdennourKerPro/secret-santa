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
    <Frame glow="center" home={false}>
      <main className="mx-auto -mt-10 flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 pb-10 text-center short:mt-0 short:max-w-3xl short:flex-row short:gap-8 short:pb-4 short:text-left">
        <div className="welcome-globe short:shrink-0">
          <button type="button" onClick={() => setShakes(shakes + 1)} aria-label="Secouer la boule à neige"
            className="block rounded-full outline-offset-8 [-webkit-tap-highlight-color:transparent]">
            {/* A new key restarts the shake and its flurry. */}
            <span key={shakes} className={`block ${shakes ? "globe-shake" : ""}`}>
              <SnowGlobe flurry className="w-[min(60vw,270px)] drop-shadow-[0_30px_60px_rgba(0,0,0,0.5)] [@media(max-height:680px)]:w-44 short:w-36" />
            </span>
          </button>
        </div>

        <div className="flex w-full flex-col items-center short:items-start">
          <h1 aria-label={TITLE} className="mt-2 whitespace-nowrap font-display font-extralight uppercase leading-none text-or-pale [font-size:clamp(3.25rem,15.5vw,6.5rem)] [text-shadow:0_0_40px_rgba(255,80,100,0.35)] short:mt-0 short:text-6xl">
            {[...TITLE].map((letter, i) => (
              <span key={i} aria-hidden="true" className="welcome-letter inline-block" style={{ animationDelay: `${1000 + i * 45}ms` }}>
                {letter === " " ? "\u00a0" : letter}
              </span>
            ))}
          </h1>
          <p className="welcome-rise mt-4 max-w-xs text-balance text-lg text-or-pale/90 short:mt-2 short:max-w-sm short:text-base" style={{ animationDelay: "1750ms" }}>
            Le tirage au sort de Noël où personne ne sait qui offre à qui.
          </p>
          <nav aria-label="Commencer" className="welcome-rise mt-8 grid w-full max-w-xs gap-3 short:mt-4 short:max-w-none short:grid-flow-col short:justify-start" style={{ animationDelay: "2050ms" }}>
            <ButtonLink href="/compte/inscription">Créer un compte</ButtonLink>
            <ButtonLink href="/connexion" variant="secondary">Se connecter</ButtonLink>
          </nav>
        </div>
      </main>
    </Frame>
  );
}
