import { PGlite } from "@electric-sql/pglite";
import { createECDH, randomBytes } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { generateRequestDetails, sendNotification } from "web-push";
import * as schema from "@/db/schema";
import { reactToMessage, sendMessage } from "@/app/cadeau/[token]/actions";
import { runDraw } from "@/app/orga/[token]/actions";
import { sendMail, sendMails } from "@/lib/mail";
import { hashToken, newToken } from "@/lib/tokens";
import { disableNotifications, enableNotifications, testNotification } from "@/app/mes-secret-santa/notifications";
import { notifyAccount, pushKeys, subscriptionSchema } from "./push";

const fixtures = vi.hoisted(() => ({
  adapter: undefined as unknown as ReturnType<typeof drizzle<typeof schema>>,
  deferred: [] as Promise<unknown>[],
  secret: undefined as string | undefined,
}));
vi.mock("@/db", async () => ({ ...await import("@/db/schema"), db: () => fixtures.adapter }));
vi.mock("@/db/transaction", () => ({ inTransaction: (work: Parameters<typeof fixtures.adapter.transaction>[0]) => fixtures.adapter.transaction(work) }));
vi.mock("@/lib/mail", async (original) => ({ ...await original<typeof import("@/lib/mail")>(), sendMail: vi.fn(), sendMails: vi.fn(async (mails: unknown[]) => mails.map(() => null)) }));
vi.mock("web-push", async (original) => ({ ...await original<typeof import("web-push")>(), sendNotification: vi.fn() }));
vi.mock("next/server", () => ({ after: (work: () => Promise<unknown>) => fixtures.deferred.push(work()) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), io: async () => {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => fixtures.secret && { value: fixtures.secret } }) }));

const { account, accountSession, participant, pushKey, pushSubscription, santa } = schema;
const engine = new PGlite();
const sql = drizzle(engine, { schema });
fixtures.adapter = sql;
const send = vi.mocked(sendNotification);

function phone(host = "fcm.googleapis.com") {
  const keys = createECDH("prime256v1");
  const auth = randomBytes(16);
  const p256dh = keys.generateKeys("base64url");
  return { keys, auth, subscription: { endpoint: `https://${host}/send/${newToken()}`, expirationTime: null, keys: { p256dh, auth: auth.toString("base64url") } } };
}

async function signUp(name: string, expiresAt = new Date(Date.now() + 60_000)) {
  const [owner] = await sql.insert(account).values({ email: `${name}-${newToken()}@example.com`, passwordHash: "x" }).returning();
  const secret = newToken();
  await sql.insert(accountSession).values({ accountId: owner.id, tokenHash: hashToken(secret), expiresAt });
  return { ...owner, secret };
}

/** Runs an action as someone signed in, then waits for the work left after the response. */
async function as<T>(secret: string | undefined, work: () => Promise<T>) {
  fixtures.secret = secret;
  const result = await work();
  await Promise.all(fixtures.deferred.splice(0));
  return result;
}

const sent = () => send.mock.calls.map(([target, payload]) => ({ endpoint: target.endpoint, ...JSON.parse(String(payload)) }));
const notice = { title: "Titre", body: "Texte", url: "/mes-secret-santa", tag: "t" };

beforeAll(async () => {
  const folder = new URL("../../drizzle/", import.meta.url);
  for (const file of (await readdir(folder)).filter((name) => name.endsWith(".sql")).sort()) {
    await engine.exec(await readFile(new URL(file, folder), "utf8"));
  }
}, 30_000);
beforeEach(() => {
  vi.stubEnv("SANTA_ACCOUNTS", "on");
  vi.spyOn(console, "error").mockImplementation(() => {});
  send.mockResolvedValue({ statusCode: 201, body: "", headers: {} });
});
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
afterAll(() => engine.close());

it("crée une seule clé et chiffre un message que seul le téléphone peut lire", async () => {
  const [one] = await Promise.all([pushKeys(), pushKeys()]);
  expect(await sql.select().from(pushKey)).toEqual([{ id: 1, privateKey: one.privateKey }]);
  const { keys, auth, subscription } = phone();
  const request = generateRequestDetails(subscription, JSON.stringify(notice), { vapidDetails: { subject: "https://santa.example", ...one } });
  const ece = createRequire(import.meta.url)("http_ece");
  const clear = ece.decrypt(request.body, { version: "aes128gcm", privateKey: keys, authSecret: auth.toString("base64url") });
  expect(JSON.parse(clear.toString())).toEqual(notice);
  expect(request.headers).toMatchObject({ Authorization: expect.stringContaining(`k=${one.publicKey}`) });
});

it("n’accepte que les services de notification des navigateurs", () => {
  for (const host of ["fcm.googleapis.com", "web.push.apple.com", "updates.push.services.mozilla.com", "wns2-par02p.notify.windows.com"]) {
    expect(subscriptionSchema.safeParse(phone(host).subscription).success).toBe(true);
  }
  const { subscription } = phone();
  for (const endpoint of ["http://fcm.googleapis.com/x", "https://localhost/x", "https://169.254.169.254/x", "https://fcm.googleapis.com.evil.example/x",
    "https://evilpush.apple.com/x", "https://fcm.googleapis.com:8443/x", "https://a@fcm.googleapis.com/x", "nope"]) {
    expect(subscriptionSchema.safeParse({ ...subscription, endpoint }).success, endpoint).toBe(false);
  }
  expect(subscriptionSchema.safeParse({ ...subscription, keys: { p256dh: "abc", auth: "abc" } }).success).toBe(false);
});

it("lie un téléphone à une session, et à un seul compte", async () => {
  const camille = await signUp("camille");
  const hugo = await signUp("hugo");
  const device = phone().subscription;
  expect(await as(undefined, () => enableNotifications(device))).toBe(false);
  expect(await as(camille.secret, () => enableNotifications({ ...device, endpoint: "https://evil.example" }))).toBe(false);
  expect(await as(camille.secret, () => enableNotifications(device))).toBe(true);
  expect(await as(camille.secret, testNotification)).toBe(true);
  expect(await as(hugo.secret, testNotification)).toBe(false);

  expect(await as(hugo.secret, () => enableNotifications(device))).toBe(true);
  send.mockClear();
  await notifyAccount(camille.id, notice);
  expect(send).not.toHaveBeenCalled();
  await notifyAccount(hugo.id, notice);
  expect(sent()).toEqual([{ endpoint: device.endpoint, ...notice }]);

  await as(hugo.secret, disableNotifications);
  expect(await as(hugo.secret, testNotification)).toBe(false);
});

it("se tait après la déconnexion ou l’expiration, et oublie les téléphones disparus", async () => {
  const camille = await signUp("camille");
  await as(camille.secret, () => enableNotifications(phone().subscription));
  await sql.delete(accountSession).where(eq(accountSession.accountId, camille.id));
  await notifyAccount(camille.id, notice);

  const old = await signUp("ancien", new Date(Date.now() - 1000));
  const { endpoint, keys } = phone().subscription;
  await sql.insert(pushSubscription).values({ sessionHash: hashToken(old.secret), endpoint, ...keys });
  await notifyAccount(old.id, notice);
  expect(send).not.toHaveBeenCalled();

  const hugo = await signUp("hugo");
  const mine = eq(pushSubscription.sessionHash, hashToken(hugo.secret));
  await as(hugo.secret, () => enableNotifications(phone().subscription));
  send.mockRejectedValueOnce(Object.assign(new Error("panne"), { statusCode: 500 }));
  await notifyAccount(hugo.id, notice);
  expect(await sql.select().from(pushSubscription).where(mine)).toHaveLength(1);
  send.mockRejectedValueOnce(Object.assign(new Error("parti"), { statusCode: 410 }));
  await notifyAccount(hugo.id, notice);
  expect(await sql.select().from(pushSubscription).where(mine)).toHaveLength(0);
});

it("prévient du tirage puis de chaque message, et n’envoie un mail que sans notification", async () => {
  const people = await Promise.all(["Camille", "Marie", "Hugo"].map(async (name) => {
    const owner = await signUp(name);
    const { subscription } = phone();
    await as(owner.secret, () => enableNotifications(subscription));
    return { name, ...owner, endpoint: subscription.endpoint };
  }));
  const [event] = await sql.insert(santa).values({
    name: "Noël en famille", exchangeDate: "2026-12-31", budget: 20, organizerEmail: people[0].email,
    organizerName: "Camille", organizerTokenHash: hashToken(newToken()), organizerAccountId: people[0].id,
  }).returning();
  await sql.insert(participant).values(people.map((p) => ({ santaId: event.id, name: p.name, email: p.email, accountId: p.id })));
  const access = { kind: "account", id: event.id } as const;
  const gift = `/evenements/${event.id}/cadeau`;

  expect(await as(people[0].secret, () => runDraw(access, {}))).toMatchObject({ ok: expect.any(String) });
  expect(sent().map((n) => n.endpoint).sort()).toEqual(people.map((p) => p.endpoint).sort());
  expect(sent()[0]).toMatchObject({ title: "Le tirage est fait !", url: gift });

  await sql.update(participant).set({ openedAt: new Date() }).where(eq(participant.santaId, event.id));
  const pairs = await sql.select().from(schema.assignment).where(eq(schema.assignment.santaId, event.id));
  const players = await sql.select().from(participant).where(eq(participant.santaId, event.id));
  const personOf = (id: string) => people.find((p) => p.id === players.find((player) => player.id === id)!.accountId)!;
  const giver = personOf(pairs[0].giverId);
  const receiver = personOf(pairs[0].receiverId);
  const form = new FormData();
  form.set("body", "Tu aimes le chocolat ?");

  for (const [from, to, role, title, page] of [
    [giver, receiver, "out", "Ton Père Noël secret t’a écrit", "/pere-noel"],
    [giver, receiver, "out", "Ton Père Noël secret t’a écrit", "/pere-noel"],
    [receiver, giver, "in", "Tu as un nouveau message secret", "/tire-au-sort"],
  ] as const) {
    send.mockClear();
    expect(await as(from.secret, () => sendMessage(access, role, form))).toMatchObject({ ok: "Envoyé." });
    expect(sent()).toEqual([{ endpoint: to.endpoint, title, body: "Noël en famille", url: gift + page, tag: gift + page }]);
  }
  expect(vi.mocked(sendMails).mock.calls.map(([mails]) => mails.length)).toEqual([3]); // the draw, in one request
  expect(sendMail).not.toHaveBeenCalled(); // every message reached a phone

  // A first reaction notifies the author of the message, in both directions.
  const thread = await sql.select().from(schema.message).where(eq(schema.message.giverId, pairs[0].giverId));
  const fromGiver = thread.find((m) => m.fromGiver)!.id;
  const fromReceiver = thread.find((m) => !m.fromGiver)!.id;
  for (const [from, to, role, id, title, page] of [
    [giver, receiver, "out", fromReceiver, "Ton Père Noël secret a réagi à ton message", "/pere-noel"],
    [receiver, giver, "in", fromGiver, "Quelqu’un a réagi à ton message secret", "/tire-au-sort"],
  ] as const) {
    send.mockClear();
    expect(await as(from.secret, () => reactToMessage(access, role, id, "❤️"))).toMatchObject({ ok: expect.any(String) });
    expect(sent()).toEqual([{ endpoint: to.endpoint, title, body: "Noël en famille", url: gift + page, tag: `${gift}${page}#reaction` }]);
    // Changing it, removing it or reacting to one's own message stays silent.
    send.mockClear();
    await as(from.secret, () => reactToMessage(access, role, id, "👍"));
    await as(from.secret, () => reactToMessage(access, role, id, null));
    await as(from.secret, () => reactToMessage(access, role, role === "out" ? fromGiver : fromReceiver, "😂"));
    expect(send).not.toHaveBeenCalled();
  }
  send.mockRejectedValueOnce(new Error("service en panne"));
  expect(await as(giver.secret, () => reactToMessage(access, "out", fromReceiver, "🎅"))).toMatchObject({ ok: expect.any(String) });
  expect(sendMail).not.toHaveBeenCalled(); // never a mail for a reaction

  // Without a working phone, the mail comes back, at most once a day and per direction.
  const write = () => as(giver.secret, () => sendMessage(access, "out", form));
  vi.mocked(sendMail).mockClear();
  send.mockRejectedValue(new Error("service en panne"));
  vi.mocked(sendMail).mockRejectedValueOnce(new Error("mail en panne"));
  for (let i = 0; i < 3; i++) expect(await write()).toMatchObject({ ok: "Envoyé." });
  expect(vi.mocked(sendMail).mock.calls.map(([mail]) => mail.to)).toEqual([receiver.email, receiver.email]); // failed, then sent

  vi.mocked(sendMail).mockClear();
  await as(giver.secret, disableNotifications);
  await as(receiver.secret, () => sendMessage(access, "in", form));
  expect(vi.mocked(sendMail).mock.calls.map(([mail]) => mail.to)).toEqual([giver.email]);
});

it("affiche la notification et ouvre la bonne page", async () => {
  const handlers: Record<string, (event: unknown) => void> = {};
  const page = { focus: async () => page, navigate: vi.fn(async () => page) };
  const self = {
    addEventListener: (name: string, handler: (event: unknown) => void) => { handlers[name] = handler; },
    location: { origin: "https://santa.example" },
    registration: { showNotification: vi.fn(async () => {}) },
    clients: { matchAll: vi.fn(async () => [page]), openWindow: vi.fn() },
  };
  runInNewContext(await readFile(new URL("../../public/sw.js", import.meta.url), "utf8"), { self, URL });
  const trigger = async (name: string, event: object) => {
    let work: unknown;
    handlers[name]({ ...event, waitUntil: (promise: unknown) => { work = promise; } });
    await work;
  };
  await trigger("push", { data: { json: () => notice } });
  expect(self.registration.showNotification).toHaveBeenCalledWith("Titre", expect.objectContaining({ body: "Texte", tag: "t", data: { url: notice.url } }));
  const click = { notification: { close: vi.fn(), data: { url: notice.url } } };
  await trigger("notificationclick", click);
  expect(page.navigate).toHaveBeenCalledWith("https://santa.example/mes-secret-santa");
  expect(self.clients.openWindow).not.toHaveBeenCalled();
  self.clients.matchAll.mockResolvedValue([]);
  await trigger("notificationclick", click);
  expect(self.clients.openWindow).toHaveBeenCalledWith("https://santa.example/mes-secret-santa");
});
