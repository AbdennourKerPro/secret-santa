import { organizerAccess, organizerAccessPath, type EventAccess } from "@/lib/account/event-access";
import { Suspense } from "react";
import { CalendarDays, Check, Eye, Mail, Trash2, Wallet } from "lucide-react";
import { accountsEnabled } from "@/lib/account/config";
import { isGone } from "@/lib/account/deletion";
import { Frame, PageTitle, panelClass } from "@/components/Frame";
import { MascotIcon } from "@/components/mascots/Mascots";
import { SantaList } from "@/components/scenes/SantaList";
import { formatDate } from "@/lib/mail";
import { participantsOf } from "@/lib/queries";
import { MAX_PARTICIPANTS, MIN_PARTICIPANTS } from "@/lib/validation";
import { AddParticipantForm, DrawButton, ReminderButton, ResendAllButton } from "./Controls";
import { DeleteEvent } from "./DeleteEvent";
import { removeParticipant } from "./actions";
import { EditEvent } from "./EditEvent";
import { Remember } from "./Remember";

export function OrganizerPage({ credential }: { credential: Promise<EventAccess> }) {
  return (
    <Frame>
      <Suspense fallback={<p className="px-5 pt-6 text-or-pale/80 sm:px-8">Chargement…</p>}>
        <Dashboard credential={credential} />
      </Suspense>
    </Frame>
  );
}

function Status({ p, drawn }: { p: { emailSentAt: Date | null; openedAt: Date | null }; drawn: boolean }) {
  const base = "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold";
  if (!drawn) return null;
  if (p.openedAt) return <span className={`${base} bg-or/15 text-or`}><Eye size={14} aria-hidden="true" />A ouvert son cadeau</span>;
  if (p.emailSentAt) return <span className={`${base} bg-white/10 text-or-pale`}><Check size={14} aria-hidden="true" />E-mail envoyé</span>;
  return <span className={`${base} bg-[#ffb3bd]/15 text-[#ffb3bd]`}><Mail size={14} aria-hidden="true" />Envoi échoué</span>;
}

/** What the organizer should do now, always at the top. */
function NextStep({ access, people, drawn }: { access: EventAccess; people: { emailSentAt: Date | null; openedAt: Date | null }[]; drawn: boolean }) {
  const missing = MIN_PARTICIPANTS - people.length;
  const unsent = people.filter((p) => !p.emailSentAt).length;
  const opened = people.filter((p) => p.openedAt).length;

  if (!drawn && missing > 0) return (
    <Step title={`Ajoute encore ${missing} participant${missing > 1 ? "s" : ""}`}>
      <p>Il faut être au moins {MIN_PARTICIPANTS} pour lancer le tirage.{accountsEnabled() && " Chaque personne ajoutée reçoit une invitation par e-mail."}</p>
    </Step>
  );
  if (!drawn) return (
    <Step title="Tout le monde est là ?">
      <p>Lance le tirage quand la liste est complète. Il est définitif, et chacun reçoit aussitôt un e-mail pour découvrir son tirage.</p>
      <DrawButton access={access} count={people.length} />
    </Step>
  );
  if (unsent > 0) return (
    <Step title={unsent > 1 ? `${unsent} e-mails ne sont pas partis` : "Un e-mail n’est pas parti"}>
      <p>Le tirage est fait, mais {unsent > 1 ? "ces personnes ne sont pas encore prévenues" : "cette personne n’est pas encore prévenue"}.</p>
      <ResendAllButton access={access} count={unsent} />
    </Step>
  );
  return (
    <Step title={opened === people.length ? "Tout le monde a ouvert son cadeau" : "Le tirage est fait"}>
      {opened < people.length && <p>{opened === 0 ? "Chacun a reçu son e-mail. Personne n’a encore ouvert son cadeau." : `${opened} sur ${people.length} ${opened > 1 ? "ont ouvert leur" : "a ouvert son"} cadeau. Tu peux envoyer un rappel aux autres.`}</p>}
      <p className="text-sm text-or-pale/80">Les attributions restent secrètes, même pour toi.</p>
    </Step>
  );
}

function Step({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby="etape" className={`${panelClass} mt-8 grid gap-3`}>
      <h2 id="etape" className="text-balance text-2xl leading-tight text-neige">{title}</h2>
      {children}
    </section>
  );
}

const isPast = (day: string) => day < new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });

async function Dashboard({ credential }: { credential: Promise<EventAccess> }) {
  const access = await credential;
  const s = await organizerAccess(access);
  const people = await participantsOf(s.id);
  const drawn = !!s.drawnAt;
  const others = people.filter((p) => !isGone(p) && p.email.trim().toLowerCase() !== s.organizerEmail.trim().toLowerCase()).length;

  return (
    <main className="mx-auto grid w-full max-w-5xl flex-1 content-start gap-12 px-5 pb-16 pt-6 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
      {access.kind === "link" && <Remember path={organizerAccessPath(access)} name={s.name} exchangeDate={s.exchangeDate} />}

      <div className="min-w-0 lg:sticky lg:top-10 lg:self-start">
        <PageTitle>{s.name}</PageTitle>
        <ul className="mt-4 grid gap-2 text-or-pale/85">
          <li className="flex items-center gap-2.5"><CalendarDays size={18} strokeWidth={1.6} className="shrink-0" aria-hidden="true" />{formatDate(s.exchangeDate)}</li>
          <li className="flex items-center gap-2.5"><Wallet size={18} strokeWidth={1.6} className="shrink-0" aria-hidden="true" />{s.budget} {s.currency} par cadeau</li>
        </ul>
        <EditEvent access={access} name={s.name} exchangeDate={s.exchangeDate} budget={s.budget} message={s.message} drawn={drawn} />
        <NextStep access={access} people={people.filter((p) => !isGone(p))} drawn={drawn} />
        <SantaList className="mx-auto mt-10 hidden w-full max-w-[220px] lg:block" />
      </div>

      <div className="min-w-0">
      <section aria-labelledby="participants">
        <h2 id="participants" className="flex items-center gap-3 text-2xl text-neige">
          Participants
          <span className="rounded-full bg-white/10 px-3 py-0.5 font-sans text-base font-semibold text-or-pale">{people.length}</span>
        </h2>
        {!drawn && people.length < MAX_PARTICIPANTS && (
          <div className="mt-5"><AddParticipantForm access={access} main={people.length < MIN_PARTICIPANTS} /></div>
        )}
        {people.length > 0 && (
          <ul className="mt-5 divide-y divide-or-pale/15">
            {people.map((p, i) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rouge-profond/70">
                  <MascotIcon kind={(["santa", "reindeer", "elf"] as const)[i % 3]} size={34} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-neige">{p.name}</p>
                  <p className="truncate text-sm text-or-pale/75">{isGone(p) ? "Cette personne ne participe plus." : p.email}</p>
                  {drawn && !isGone(p) && <div className="mt-2"><Status p={p} drawn={drawn} /></div>}
                </div>
                {drawn ? !isGone(p) && (
                  <ReminderButton access={access} participantId={p.id} name={p.name} failed={!p.emailSentAt} />
                ) : (
                  <form action={removeParticipant.bind(null, access, p.id)}>
                    <button aria-label={`Retirer ${p.name}`} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.06] text-or-pale transition-colors hover:bg-white/[0.13] hover:text-neige">
                      <Trash2 size={18} strokeWidth={1.6} aria-hidden="true" />
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <DeleteEvent access={access} path={organizerAccessPath(access)} drawn={drawn} others={others} past={isPast(s.exchangeDate)} />
      </div>
    </main>
  );
}
