import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import { hashToken, newToken } from "@/lib/tokens";
import { confirmLink, inspectLink, login, logout, requestLink } from "@/app/compte/actions";
import { safeReturn } from "./config";
import { organizerAccess, participantAccess } from "./event-access";
import { approveHistorical, deliverInvitation, previewMigration } from "./invitations";
import { sendAccountMail } from "./mail";
import { hashPassword, validNewPassword, verifyPassword } from "./password";
import { completeLink, linkBySecret } from "./store";

const fixtures = vi.hoisted(() => ({
  adapter: undefined as unknown as ReturnType<typeof drizzle<typeof schema>>,
  deferred: [] as Promise<unknown>[],
  cookies: new Map<string, string>(),
}));
vi.mock("@/db", async () => ({ ...await import("@/db/schema"), db: () => fixtures.adapter }));
vi.mock("@/db/transaction", () => ({ inTransaction: (work: Parameters<typeof fixtures.adapter.transaction>[0]) => fixtures.adapter.transaction(work) }));
vi.mock("./mail", () => ({ sendAccountMail: vi.fn() }));
vi.mock("./session", async (original) => ({ ...await original<typeof import("./session")>(), currentAccount: vi.fn() }));
vi.mock("next/server", () => ({ after: (work: () => Promise<unknown>) => fixtures.deferred.push(work()) }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => ({ value: fixtures.cookies.get(name) }),
    set: (name: string, value: string) => fixtures.cookies.set(name, value),
    delete: (name: string) => fixtures.cookies.delete(name),
  }),
}));
import { currentAccount } from "./session";

const { account, accountLink, accountSession, assignment, invitationDelivery, message, participant, santa, wishlist } = schema;
const organizerSecret = newToken();
const playerSecret = newToken();

const engine = new PGlite();
const sql = drizzle(engine, { schema });
fixtures.adapter = sql;

async function applyMigration(name: string) {
  await engine.exec(await readFile(new URL(`../../../drizzle/${name}.sql`, import.meta.url), "utf8"));
}

async function makeEvent(email: string, drawnAt: Date | null = null) {
  const [event] = await sql.insert(santa).values({
    name: "Noël en famille", exchangeDate: "2026-12-24", budget: 20,
    organizerEmail: email, organizerName: "Camille", organizerTokenHash: hashToken(newToken()), drawnAt,
  }).returning();
  return event;
}

async function issueLink(email: string, purpose: "activate" | "reset" = "activate", accountId?: string, until = Date.now() + 60_000) {
  const secret = newToken();
  const [link] = await sql.insert(accountLink).values({
    email, purpose, accountId, tokenHash: hashToken(secret), expiresAt: new Date(until),
  }).returning();
  return { secret, link };
}

describe("comptes sur une copie PostgreSQL isolée", () => {
  const email = "camille@example.com";
  let eventId: string;
  let giverId: string;
  let receiverId: string;
  const drawnAt = new Date("2026-12-01T10:00:00Z");
  const openedAt = new Date("2026-12-02T10:00:00Z");

  beforeAll(async () => {
    await applyMigration("0000_bored_roland_deschain");
    await applyMigration("0001_known_yellow_claw");
    await applyMigration("0002_notification_quotidienne");
    const inserted = await engine.query<{ id: string }>(
      "insert into santa (name, exchange_date, budget, organizer_email, organizer_name, organizer_token_hash, drawn_at) values ('Noël', '2026-12-24', 20, $1, 'Camille', $2, $3) returning id",
      ["  CAMILLE@example.com  ", hashToken(organizerSecret), drawnAt],
    );
    eventId = inserted.rows[0].id;
    const people = await engine.query<{ id: string }>(
      "insert into participant (santa_id, name, email, token_hash, opened_at) values ($1, 'Camille', $2, $3, $4), ($1, 'Marie', 'marie@example.com', null, null) returning id",
      [eventId, email, hashToken(playerSecret), openedAt],
    );
    [giverId, receiverId] = people.rows.map((row) => row.id);
    await engine.query("insert into assignment (santa_id, giver_id, receiver_id) values ($1, $2, $3)", [eventId, giverId, receiverId]);
    await engine.query("insert into wishlist (participant_id, content) values ($1, 'Un livre')", [giverId]);
    await engine.query("insert into message (giver_id, from_giver, body) values ($1, true, 'Quel genre de livre ?')", [giverId]);
    await applyMigration("0003_comptes");
    await applyMigration("0004_images_messages");
    await applyMigration("0006_reactions");
  }, 30_000);

  afterAll(() => engine.close());
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    fixtures.cookies.clear();
  });

  it("rattache le double rôle approuvé sans modifier les données ni les liens historiques", async () => {
    const otherEvent = await makeEvent(email);
    expect((await previewMigration(eventId)).find((candidate) => candidate.email === email))
      .toMatchObject({ organizer: true, playerCount: 1, organizerLinked: false, participantLinked: false });
    expect(await approveHistorical(eventId, email)).toBe(true);
    expect(sendAccountMail).not.toHaveBeenCalled();
    vi.stubEnv("SANTA_ACCOUNTS", "pilot");
    const form = new FormData();
    form.set("email", email);
    await requestLink("create", {}, form);
    await Promise.all(fixtures.deferred.splice(0));
    const [recipient, kind, url] = vi.mocked(sendAccountMail).mock.calls[0];
    expect([recipient, kind]).toEqual([email, "activate"]);
    const secret = url.split("#")[1];
    const link = await linkBySecret(secret, "activate");
    if (!link) throw new Error("Lien d’activation introuvable");
    const attempts = await Promise.all([completeLink(link, "hash-initial"), completeLink(link, "autre-hash")]);
    expect(attempts.map(({ status }) => status).sort()).toEqual(["expired", "ok"]);
    expect(await linkBySecret(secret, "activate")).toBeUndefined();
    const [owner] = await sql.select().from(account).where(eq(account.email, email));

    expect((await sql.select().from(santa).where(eq(santa.id, eventId)))[0]).toMatchObject({
      organizerAccountId: owner.id, drawnAt, organizerTokenHash: hashToken(organizerSecret),
    });
    expect((await sql.select().from(participant).where(eq(participant.id, giverId)))[0]).toMatchObject({
      accountId: owner.id, openedAt, tokenHash: hashToken(playerSecret),
    });
    expect((await sql.select().from(santa).where(eq(santa.id, otherEvent.id)))[0].organizerAccountId).toBeNull();
    expect(await sql.select().from(assignment)).toEqual([{ santaId: eventId, giverId, receiverId }]);
    expect((await sql.select().from(wishlist))[0]).toMatchObject({ participantId: giverId, content: "Un livre" });
    expect((await sql.select().from(message))[0]).toMatchObject({ giverId, body: "Quel genre de livre ?" });
    expect(await approveHistorical(eventId, email)).toBe(true);
    expect(await approveHistorical(otherEvent.id, email)).toBe(true);
    expect((await sql.select().from(santa).where(eq(santa.id, otherEvent.id)))[0].organizerAccountId).toBe(owner.id);

    const active = vi.mocked(currentAccount);
    active.mockResolvedValue(owner);
    expect(await organizerAccess({ kind: "account", id: eventId })).toMatchObject({ id: eventId });
    expect(await participantAccess({ kind: "account", id: eventId })).toMatchObject({ p: { id: giverId } });
    active.mockResolvedValue({ id: receiverId, email: "marie@example.com" });
    await expect(organizerAccess({ kind: "account", id: eventId })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK");
    await expect(participantAccess({ kind: "account", id: eventId })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK");
    expect(await organizerAccess({ kind: "link", token: organizerSecret })).toMatchObject({ id: eventId });
    expect(await participantAccess({ kind: "link", token: playerSecret })).toMatchObject({ p: { id: giverId } });

    const reset = await issueLink(email, "reset", owner.id);
    const otherReset = await issueLink(email, "reset", owner.id);
    expect(await linkBySecret(reset.secret, "activate")).toBeUndefined();
    const changes = await Promise.all([
      completeLink(reset.link, "nouveau-hash"), completeLink(otherReset.link, "autre-nouveau-hash"),
    ]);
    expect(changes.map(({ status }) => status).sort()).toEqual(["expired", "ok"]);
    expect(await linkBySecret(reset.secret, "reset")).toBeUndefined();
    expect(await linkBySecret(otherReset.secret, "reset")).toBeUndefined();
    const sessions = await sql.select().from(accountSession).where(eq(accountSession.accountId, owner.id));
    expect(sessions).toHaveLength(1);
    const winner = changes.find((change) => change.status === "ok");
    expect(sessions[0].tokenHash).toBe(hashToken(winner!.session.secret));

    const extraActivation = await issueLink(email);
    expect(await completeLink(extraActivation.link, "ne-doit-pas-remplacer")).toEqual({ status: "login" });
  });

  it("bloque une boîte partagée et un lien arrivé à expiration", async () => {
    const shared = "famille@example.com";
    const event = await makeEvent(shared);
    await sql.insert(participant).values([
      { santaId: event.id, email: shared, name: "Marie" },
      { santaId: event.id, email: " FAMILLE@example.com ", name: "Léo" },
    ]);
    expect((await previewMigration(event.id))[0].reasons).toContain("Plusieurs participations pour cette adresse");
    expect(await approveHistorical(event.id, shared)).toBe(false);
    const expired = await issueLink(shared, "activate", undefined, Date.now());
    expect(await linkBySecret(expired.secret, "activate")).toBeUndefined();
    expect(await completeLink(expired.link, "test")).toEqual({ status: "expired" });
  });

  it("réutilise la même tentative après un échec d’envoi et ignore un envoi déjà réussi", async () => {
    vi.stubEnv("SANTA_ACCOUNTS", "pilot");
    vi.stubEnv("ACCOUNT_INVITATION_SECRET", "test-only-key-at-least-thirty-two-bytes");
    const email = "lea@example.com";
    const event = await makeEvent(email);
    await approveHistorical(event.id, email);
    const send = vi.mocked(sendAccountMail);
    send.mockRejectedValueOnce(new Error("Transport indisponible"));
    expect(await deliverInvitation(event.id, email)).toBe("failed");
    expect(await deliverInvitation(event.id, email)).toBe("sent");
    expect(await deliverInvitation(event.id, email)).toBe("skipped");
    expect(send.mock.calls[0]).toEqual(send.mock.calls[1]);
    expect(await sql.select().from(invitationDelivery).where(eq(invitationDelivery.santaId, event.id))).toHaveLength(1);
  });

  it("crée un compte par e-mail, ouvre une session et la révoque à la déconnexion", async () => {
    vi.stubEnv("SANTA_ACCOUNTS", "on");
    const email = "emma@example.com";
    const event = await makeEvent(email);
    const form = new FormData();
    form.set("email", email);
    const unknown = await requestLink("reset", {}, form);
    await Promise.all(fixtures.deferred.splice(0));
    expect(sendAccountMail).not.toHaveBeenCalled();
    expect(await requestLink("create", {}, form)).toEqual(unknown); // same answer: it never tells who has an account
    await Promise.all(fixtures.deferred.splice(0));
    const [recipient, kind, url] = vi.mocked(sendAccountMail).mock.calls[0];
    expect([recipient, kind]).toEqual([email, "activate"]);
    const secret = url.split("#")[1];
    expect(await inspectLink("activate", secret)).toEqual({ email });
    expect(await inspectLink("activate", secret)).toEqual({ email });
    expect(await inspectLink("reset", secret)).toBeNull();
    expect(await sql.select().from(account).where(eq(account.email, email))).toHaveLength(0);

    form.set("password", "une phrase de passe");
    form.set("confirmation", "une phrase de passe");
    await expect(confirmLink("activate", secret, {}, form)).rejects.toThrow("NEXT_REDIRECT");
    const sessionSecret = fixtures.cookies.get("santa-session")!;
    const [owner] = await sql.select().from(account).where(eq(account.email, email));
    expect((await sql.select().from(accountSession).where(eq(accountSession.accountId, owner.id)))[0].tokenHash)
      .toBe(hashToken(sessionSecret));
    expect((await sql.select().from(santa).where(eq(santa.id, event.id)))[0].organizerAccountId).toBeNull();
    expect(await inspectLink("activate", secret)).toBeNull();

    await expect(logout()).rejects.toThrow("NEXT_REDIRECT");
    expect(fixtures.cookies.has("santa-session")).toBe(false);
    expect(await sql.select().from(accountSession).where(eq(accountSession.accountId, owner.id))).toHaveLength(0);
    await expect(login("/mes-secret-santa", {}, form)).rejects.toThrow("NEXT_REDIRECT");
    expect(fixtures.cookies.get("santa-session")).not.toBe(sessionSecret);
  });
});

it("hachage Argon2id, limites de phrase de passe et retours internes", async () => {
  const password = "une phrase de passe";
  const hash = await hashPassword(password);
  expect(hash).toMatch(/^\$argon2id\$/);
  expect(await verifyPassword(password, hash)).toBe(true);
  expect(await verifyPassword(password, undefined)).toBe(false);
  expect(await verifyPassword("mot de passe différent", hash)).toBe(false);
  expect(validNewPassword("é".repeat(512))).toBe(true);
  expect(validNewPassword("é".repeat(513))).toBe(false);
  expect(safeReturn("//evil.example")).toBe("/mes-secret-santa");
  const internal = "/evenements/00000000-0000-0000-0000-000000000000/cadeau/pere-noel";
  expect(safeReturn(internal)).toBe(internal);
});
