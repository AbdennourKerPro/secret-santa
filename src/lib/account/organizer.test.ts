import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import { addParticipant, removeParticipant, resendUnsent, runDraw, sendReminder } from "@/app/orga/[token]/actions";
import { createSanta } from "@/app/nouveau/actions";
import { MailError, sendMail, sendMails } from "@/lib/mail";
import { hashToken, newToken } from "@/lib/tokens";
import { currentAccount } from "./session";

const fixtures = vi.hoisted(() => ({ adapter: undefined as unknown as ReturnType<typeof drizzle<typeof schema>> }));
vi.mock("@/db", async () => ({ ...await import("@/db/schema"), db: () => fixtures.adapter }));
vi.mock("@/db/transaction", () => ({ inTransaction: (work: Parameters<typeof fixtures.adapter.transaction>[0]) => fixtures.adapter.transaction(work) }));
vi.mock("@/lib/mail", async (original) => ({ ...await original<typeof import("@/lib/mail")>(), sendMail: vi.fn(), sendMails: vi.fn() }));
vi.mock("./session", () => ({ currentAccount: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), io: async () => {} }));

const { account, participant, santa } = schema;
const engine = new PGlite();
const sql = drizzle(engine, { schema });
fixtures.adapter = sql;

const person = (name: string, email = `${name}@example.com`) => {
  const form = new FormData();
  form.set("name", name);
  form.set("email", email);
  return form;
};

/** Signs a new organizer in, with an event of their own. */
async function organizer() {
  const [owner] = await sql.insert(account).values({ email: `${newToken()}@example.com`, passwordHash: "x" }).returning();
  vi.mocked(currentAccount).mockResolvedValue(owner);
  const [event] = await sql.insert(santa).values({
    name: "Noël du bureau", exchangeDate: "2027-12-16", budget: 15, organizerEmail: owner.email, organizerName: "Karim",
    organizerTokenHash: hashToken(newToken()), organizerAccountId: owner.id,
  }).returning();
  return { owner, event, access: { kind: "account", id: event.id } as const };
}

beforeAll(async () => {
  const folder = new URL("../../../drizzle/", import.meta.url);
  for (const file of (await readdir(folder)).filter((name) => name.endsWith(".sql")).sort()) {
    await engine.exec(await readFile(new URL(file, folder), "utf8"));
  }
}, 30_000);
beforeEach(() => {
  vi.stubEnv("SANTA_ACCOUNTS", "on");
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("APP_URL", "https://santa.test");
  vi.stubEnv("RESEND_API_KEY", "test");
  vi.stubEnv("ACCOUNT_INVITATION_SECRET", "test-only-key-at-least-thirty-two-bytes");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(sendMails).mockImplementation(async (mails) => mails.map(() => null));
});
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
afterAll(() => engine.close());

it("invite au nom de l’organisateur, avec un lien pour créer son compte", async () => {
  const { access } = await organizer();
  expect(await addParticipant(access, {}, person("Lea"))).toMatchObject({ ok: expect.any(String) });
  const [mail] = vi.mocked(sendMail).mock.calls[0];
  expect(mail).toMatchObject({ to: "lea@example.com", subject: "Karim t’invite au Secret Santa « Noël du bureau »" });
  expect(mail.text).toMatch(/https:\/\/santa\.test\/compte\/activate#[\w-]{43}/);
});

it("bloque les invitations répétées à une adresse et au-delà du maximum par jour", async () => {
  const { access, event } = await organizer();
  const add = (name: string, email?: string) => addParticipant(access, {}, person(name, email));
  const remove = async (email: string) => {
    const [p] = await sql.select().from(participant).where(eq(participant.email, email));
    await removeParticipant(access, p.id);
  };
  for (let i = 0; i < 5; i++) {
    expect(await add("Cible", "cible@example.com")).toMatchObject({ ok: expect.any(String) });
    await remove("cible@example.com");
  }
  expect(await add("Cible", "cible@example.com")).toMatchObject({ error: expect.stringContaining("Cette adresse") });
  // A second account does not help either.
  const other = await organizer();
  expect(await addParticipant(other.access, {}, person("Cible", "cible@example.com"))).toMatchObject({ error: expect.stringContaining("Cette adresse") });

  const [owner] = await sql.select().from(account).where(eq(account.id, event.organizerAccountId!));
  vi.mocked(currentAccount).mockResolvedValue(owner);
  for (let i = 0; i < 54; i++) expect(await add(`p${i}`)).toMatchObject({ ok: expect.any(String) });
  vi.mocked(sendMail).mockClear();
  expect(await add("detrop")).toMatchObject({ error: expect.stringContaining("60 invitations") });
  expect(sendMail).not.toHaveBeenCalled();
}, 30_000);

it("limite les événements créés par jour", async () => {
  const { owner } = await organizer();
  const form = new FormData();
  for (const [key, value] of Object.entries({ name: "Noël", exchangeDate: "2027-12-16", budget: "15", organizerName: "Karim" })) form.set(key, value);
  for (let i = 0; i < 5; i++) await expect(createSanta({}, form)).rejects.toThrow("NEXT_REDIRECT");
  expect(await createSanta({}, form)).toMatchObject({ error: expect.stringContaining("5 Secret Santa"), values: { name: "Noël" } });
  expect(await sql.select().from(santa).where(eq(santa.organizerAccountId, owner.id))).toHaveLength(6);
});

it("renvoie en une fois les e-mails du tirage qui ne sont pas partis", async () => {
  const { access, event } = await organizer();
  for (const name of ["ana", "bob", "cleo", "dan"]) await addParticipant(access, {}, person(name));
  vi.mocked(sendMails).mockImplementationOnce(async (mails) => mails.map((_, i) => i < 2 ? null : new MailError({ name: "daily_quota_exceeded", message: "quota" })));
  expect(await runDraw(access, {})).toMatchObject({ error: expect.stringMatching(/^2 e-mail.*demain/) });
  const people = () => sql.select().from(participant).where(eq(participant.santaId, event.id)).orderBy(participant.createdAt);
  const before = await people();
  expect(before.map((p) => !!p.emailSentAt)).toEqual([true, true, false, false]);

  expect(await resendUnsent(access, {})).toMatchObject({ ok: expect.any(String) });
  const mails = vi.mocked(sendMails).mock.calls[1][0];
  expect(mails.map((mail) => mail.to)).toEqual(["cleo@example.com", "dan@example.com"]);
  const after = await people();
  expect(after.every((p) => p.emailSentAt)).toBe(true);
  expect(after.slice(0, 2).map((p) => p.tokenHash)).toEqual(before.slice(0, 2).map((p) => p.tokenHash)); // links already received still work
  expect(hashToken(mails[0].text.match(/\/cadeau\/([\w-]+)/)![1])).toBe(after[2].tokenHash);

  for (let i = 0; i < 3; i++) expect(await sendReminder(access, after[0].id, {})).toMatchObject({ status: "sent" });
  expect(await sendReminder(access, after[0].id, {})).toMatchObject({ status: "error", message: expect.stringContaining("demain") });
});
