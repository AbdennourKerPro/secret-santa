import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import { sendMessage } from "@/app/cadeau/[token]/actions";
import { removeAccount } from "@/app/compte/actions";
import { resendUnsent, sendReminder } from "@/app/orga/[token]/actions";
import { sendMail, sendMails } from "@/lib/mail";
import { receiverOf } from "@/lib/queries";
import { hashToken, newToken } from "@/lib/tokens";
import { deleteAccount, deletionPreview } from "./deletion";
import { hashPassword } from "./password";
import { currentAccount } from "./session";

const fixtures = vi.hoisted(() => ({ adapter: undefined as unknown as ReturnType<typeof drizzle<typeof schema>> }));
vi.mock("@/db", async () => ({ ...await import("@/db/schema"), db: () => fixtures.adapter }));
vi.mock("@/db/transaction", () => ({ inTransaction: (work: Parameters<typeof fixtures.adapter.transaction>[0]) => fixtures.adapter.transaction(work) }));
vi.mock("@/lib/mail", async (original) => ({ ...await original<typeof import("@/lib/mail")>(), sendMail: vi.fn(), sendMails: vi.fn(async () => []) }));
vi.mock("./session", () => ({ currentAccount: vi.fn(), clearSession: vi.fn(), sessionSecret: vi.fn(), setSession: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), io: async () => {} }));

const { account, accountInvitation, accountLink, accountSession, assignment, message, participant, pushSubscription, santa, wishlist } = schema;
const engine = new PGlite();
const sql = drizzle(engine, { schema });
fixtures.adapter = sql;

const PASSWORD = "une phrase pour les tests";
type Person = typeof account.$inferSelect;
const person = async (name: string): Promise<Person> =>
  (await sql.insert(account).values({ email: `${name}-${newToken().slice(0, 8)}@example.com`.toLowerCase(), passwordHash: await hashPassword(PASSWORD) }).returning())[0];

/** Each person draws the next one. Everybody has written a list, and both sides of every chat have spoken. */
async function event(organizer: Person, people: Person[], { drawn = true, date = "2099-12-16", name = "Noël" } = {}) {
  const [s] = await sql.insert(santa).values({
    name, exchangeDate: date, budget: 15, organizerEmail: organizer.email, organizerName: "Orga",
    organizerTokenHash: hashToken(newToken()), organizerAccountId: organizer.id, drawnAt: drawn ? new Date() : null,
  }).returning();
  const players = await sql.insert(participant).values(people.map((p) => ({
    santaId: s.id, name: p.email.split("-")[0], email: p.email, accountId: p.id, tokenHash: hashToken(newToken()), openedAt: drawn ? new Date() : null,
  }))).returning();
  await sql.insert(accountInvitation).values(players.map((p) => ({ santaId: s.id, email: p.email, participantId: p.id })));
  if (drawn) for (const [i, p] of players.entries()) {
    await sql.insert(assignment).values({ santaId: s.id, giverId: p.id, receiverId: players[(i + 1) % players.length].id });
    await sql.insert(wishlist).values({ participantId: p.id, content: `liste de ${p.name}` });
    await sql.insert(message).values([true, false].map((fromGiver) => ({
      giverId: p.id, fromGiver, body: `${fromGiver ? p.name : players[(i + 1) % players.length].name} écrit`, giverReaction: "❤️", receiverReaction: "👍",
    })));
  }
  return { s, players };
}
const rosterOf = (id: string) => sql.select().from(participant).where(eq(participant.santaId, id)).orderBy(participant.createdAt, participant.id);

beforeAll(async () => {
  const folder = new URL("../../../drizzle/", import.meta.url);
  for (const file of (await readdir(folder)).filter((name) => name.endsWith(".sql")).sort()) {
    await engine.exec(await readFile(new URL(file, folder), "utf8"));
  }
}, 30_000);
beforeEach(() => { vi.stubEnv("SANTA_ACCOUNTS", "on"); });
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
afterAll(() => engine.close());

it("efface tout ce que la personne a écrit et garde l’échange des autres", async () => {
  const [ana, bob, cleo] = await Promise.all(["ana", "bob", "cleo"].map(person));
  const { s, players } = await event(ana, [ana, bob, cleo]);
  await sql.insert(accountSession).values({ tokenHash: "session-bob", accountId: bob.id, expiresAt: new Date(Date.now() + 1e6) });
  await sql.insert(pushSubscription).values({ sessionHash: "session-bob", endpoint: "https://push.test/bob", p256dh: "x", auth: "x" });
  await sql.insert(accountLink).values({ tokenHash: "lien-bob", email: bob.email, purpose: "reset", accountId: bob.id, expiresAt: new Date() });

  await deleteAccount(bob);

  // Nothing of Bob is left in any table.
  for (const table of [account, accountSession, pushSubscription, accountLink, accountInvitation, santa, participant, assignment, wishlist, message]) {
    const content = JSON.stringify(await sql.select().from(table));
    expect(content).not.toContain(bob.email);
    expect(content).not.toMatch(/bob/i);
  }
  const roster = await rosterOf(s.id);
  expect(roster.find((p) => p.id === players[1].id)).toMatchObject({ name: "Compte supprimé", email: "", accountId: null, tokenHash: null });
  // The others keep their draw, their list and their own words. Bob's reactions are gone.
  expect(await sql.select().from(assignment).where(eq(assignment.santaId, s.id))).toHaveLength(3);
  expect(await receiverOf(players[0].id)).toMatchObject({ gone: true });
  expect(await receiverOf(players[1].id)).toMatchObject({ name: "cleo", gone: false });
  const kept = await sql.select().from(message).innerJoin(participant, and(eq(participant.id, message.giverId), eq(participant.santaId, s.id)));
  expect(kept.map(({ message: m }) => m.body).sort()).toEqual(["ana écrit", "ana écrit", "cleo écrit", "cleo écrit"]);
  expect(kept.find(({ message: m }) => m.giverId === players[0].id)?.message).toMatchObject({ giverReaction: "❤️", receiverReaction: null });
  expect(kept.find(({ message: m }) => m.giverId === players[1].id)?.message).toMatchObject({ giverReaction: null, receiverReaction: "👍" });
});

it("efface aussi une place jamais liée au compte", async () => {
  const [ana, bob, cleo] = await Promise.all(["ana", "bob", "cleo"].map(person));
  const { s, players } = await event(ana, [ana, bob, cleo]);
  await sql.update(participant).set({ accountId: null }).where(eq(participant.id, players[1].id));
  await sql.update(santa).set({ organizerAccountId: null, organizerEmail: bob.email }).where(eq(santa.id, s.id));
  expect(await deletionPreview(bob)).toEqual({ deleted: [], orphaned: ["Noël"], giving: ["Noël"] });
  await deleteAccount(bob);
  expect((await rosterOf(s.id)).map((p) => p.email)).not.toContain(bob.email);
  expect((await sql.select().from(santa).where(eq(santa.id, s.id)))[0]).toMatchObject({ organizerEmail: "" });
});

it("n’écrit plus à une personne partie", async () => {
  const [ana, bob, cleo] = await Promise.all(["ana", "bob", "cleo"].map(person));
  const { s, players } = await event(ana, [ana, bob, cleo]);
  await deleteAccount(bob);
  vi.mocked(currentAccount).mockResolvedValue(ana);
  const access = { kind: "account", id: s.id } as const;
  await resendUnsent(access, {});
  expect(vi.mocked(sendMails).mock.calls[0][0].map((mail) => mail.to).sort()).toEqual([ana.email, cleo.email].sort());
  expect(await sendReminder(access, players[1].id, {})).toMatchObject({ status: "error" });
  const form = new FormData();
  form.set("body", "Tu es là ?");
  expect(await sendMessage(access, "out", form)).toMatchObject({ error: expect.stringContaining("supprimé son compte") });
  vi.mocked(currentAccount).mockResolvedValue(cleo);
  expect(await sendMessage(access, "in", form)).toMatchObject({ error: expect.stringContaining("supprimé son compte") });
  expect(await sendMessage(access, "out", form)).toMatchObject({ ok: expect.any(String) });
  expect(sendMail).not.toHaveBeenCalled();
});

it("traite chaque événement selon son tirage et le rôle de la personne", async () => {
  const [ana, bob, cleo] = await Promise.all(["ana", "bob", "cleo"].map(person));
  const pending = await event(ana, [ana, bob, cleo], { drawn: false, name: "À préparer" });
  const invited = await event(bob, [ana, bob, cleo], { drawn: false, name: "Chez Bob" });
  const drawn = await event(ana, [ana, bob, cleo], { name: "En cours" });
  const past = await event(ana, [ana, bob, cleo], { date: "2020-12-16", name: "Passé" });
  expect(await deletionPreview(ana)).toEqual({ deleted: ["À préparer"], orphaned: ["En cours"], giving: ["En cours"] });

  await deleteAccount(ana);
  const left = async (id: string) => (await sql.select().from(santa).where(eq(santa.id, id)))[0];
  expect(await left(pending.s.id)).toBeUndefined();
  expect((await rosterOf(invited.s.id)).map((p) => p.email).sort()).toEqual([bob.email, cleo.email].sort());
  for (const { s } of [drawn, past]) {
    expect(await left(s.id)).toMatchObject({ organizerName: "", organizerEmail: "", organizerAccountId: null });
    expect((await left(s.id)).organizerTokenHash).not.toBe(s.organizerTokenHash);
  }

  // The event goes away with the last person.
  await deleteAccount(bob);
  expect(await left(drawn.s.id)).toBeDefined();
  await deleteAccount(cleo);
  expect(await left(drawn.s.id)).toBeUndefined();
  expect(await left(past.s.id)).toBeUndefined();
});

it("demande le bon mot de passe, avec un nombre d’essais limité", async () => {
  const ana = await person("ana");
  vi.mocked(currentAccount).mockResolvedValue(ana);
  const form = (password: string) => { const data = new FormData(); data.set("password", password); return data; };
  const exists = async () => (await sql.select().from(account).where(eq(account.id, ana.id))).length === 1;
  expect(await removeAccount({}, form("mauvais"))).toMatchObject({ error: expect.stringContaining("incorrect") });
  expect(await exists()).toBe(true);
  await expect(removeAccount({}, form(PASSWORD))).rejects.toThrow("NEXT_REDIRECT");
  expect(await exists()).toBe(false);

  const bob = await person("bob");
  vi.mocked(currentAccount).mockResolvedValue(bob);
  for (let i = 0; i < 12; i++) await removeAccount({}, form("mauvais"));
  expect(await removeAccount({}, form(PASSWORD))).toMatchObject({ error: expect.stringContaining("Trop d’essais") });
}, 30_000);
