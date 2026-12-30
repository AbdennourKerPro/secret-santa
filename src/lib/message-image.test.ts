import { PGlite } from "@electric-sql/pglite";
import { readdir, readFile } from "node:fs/promises";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import { hashToken, newToken } from "@/lib/tokens";

const fixtures = vi.hoisted(() => ({ adapter: undefined as unknown as ReturnType<typeof drizzle<typeof schema>> }));
vi.mock("@/db", async () => ({ ...await import("@/db/schema"), db: () => fixtures.adapter }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/mail", () => ({ appUrl: () => "", messageMail: () => ({}), sendMail: vi.fn() }));
import { reactToMessage, sendMessage } from "@/app/cadeau/[token]/actions";
import { loadThread } from "@/app/cadeau/[token]/data";
import { imageResponse } from "@/app/cadeau/[token]/image";
import { jpegSize, MAX_IMAGE_BYTES } from "./message-image";
import { MAX_THREAD_IMAGES, type Reaction } from "./validation";

/** Smallest thing our reader accepts: start marker, a comment to skip, then a frame header. */
const jpeg = (width: number, height: number, extra = 0) => new Uint8Array([
  0xff, 0xd8, 0xff, 0xfe, 0, 4, 1, 2,
  0xff, 0xc0, 0, 11, 8, height >> 8, height & 255, width >> 8, width & 255, 1, 1, 0x11, 0,
  ...new Array(extra).fill(7),
]);

describe("jpegSize", () => {
  it("lit les dimensions d’un JPEG", () => expect(jpegSize(jpeg(1200, 1600))).toEqual({ width: 1200, height: 1600 }));
  it("refuse les autres contenus et les fichiers tronqués", () => {
    expect(jpegSize(new TextEncoder().encode("<svg onload=alert(1)></svg>"))).toBeNull();
    expect(jpegSize(new Uint8Array())).toBeNull();
    expect(jpegSize(jpeg(1200, 1600).slice(0, 12))).toBeNull();
    expect(jpegSize(jpeg(0, 0))).toBeNull();
    expect(jpegSize(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull();
  });
});

describe("images dans la messagerie", () => {
  const engine = new PGlite();
  const sql = drizzle(engine, { schema });
  fixtures.adapter = sql;
  const tokens = [newToken(), newToken(), newToken()];
  const [giver, receiver, stranger] = tokens.map((token) => ({ kind: "link" as const, token }));
  let ids: string[];

  const form = (body: string, bytes?: Uint8Array<ArrayBuffer>) => {
    const data = new FormData();
    data.set("body", body);
    if (bytes) data.set("image", new File([bytes], "image.jpg", { type: "image/jpeg" }));
    return data;
  };
  const get = (access: typeof giver, image: string) => imageResponse(Promise.resolve(access), Promise.resolve({ image }));

  beforeAll(async () => {
    const folder = new URL("../../drizzle/", import.meta.url);
    for (const name of (await readdir(folder)).filter((f) => f.endsWith(".sql")).sort()) await engine.exec(await readFile(new URL(name, folder), "utf8"));
    const [event] = await sql.insert(schema.santa).values({
      name: "Noël", exchangeDate: "2026-12-24", budget: 20, organizerName: "Camille", organizerEmail: "c@example.com",
      organizerTokenHash: hashToken(newToken()), drawnAt: new Date(),
    }).returning();
    ids = (await sql.insert(schema.participant).values(tokens.map((token, i) => ({
      santaId: event.id, name: `P${i}`, email: `p${i}@example.com`, tokenHash: hashToken(token), openedAt: new Date(),
    }))).returning()).map((p) => p.id);
    // 0 → 1 → 2 → 0: person 2 is in the event, but not in the thread between 0 and 1.
    await sql.insert(schema.assignment).values(ids.map((id, i) => ({ santaId: event.id, giverId: id, receiverId: ids[(i + 1) % 3] })));
  }, 30_000);
  afterAll(() => engine.close());

  it("envoie une image sans texte, lisible par les deux personnes de la conversation seulement", async () => {
    const bytes = jpeg(1200, 1600, 500);
    expect(await sendMessage(giver, "out", form("", bytes))).toMatchObject({ ok: "Envoyé." });
    const [seen] = await loadThread(receiver, ids[1], "in");
    expect(seen).toMatchObject({ mine: false, body: "", image: { width: 1200, height: 1600 } });
    expect(seen.image!.src).toBe(`/cadeau/${receiver.token}/image/${seen.id}`);

    for (const access of [giver, receiver]) {
      const response = await get(access, seen.id);
      expect(response.headers.get("Content-Type")).toBe("image/jpeg");
      expect(response.headers.get("Cache-Control")).toContain("private");
      expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
    }
    await expect(get(stranger, seen.id)).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK");
    await expect(get({ kind: "link", token: newToken() }, seen.id)).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK");
    await expect(get(giver, "pas-un-uuid")).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK");
  });

  it("refuse un message vide, un faux JPEG et une image trop lourde", async () => {
    const before = (await loadThread(giver, ids[0], "out")).length;
    expect((await sendMessage(giver, "out", form("  "))).errors?.body).toBeDefined();
    expect((await sendMessage(giver, "out", form("", new TextEncoder().encode("<html></html>")))).error).toBeDefined();
    expect((await sendMessage(giver, "out", form("", jpeg(10, 10, MAX_IMAGE_BYTES)))).error).toBeDefined();
    expect(await loadThread(giver, ids[0], "out")).toHaveLength(before);
  });

  it("garde une réaction par personne, modifiable, et ignore les autres conversations", async () => {
    await sendMessage(giver, "out", form("Devine !"));
    const read = async () => [(await loadThread(giver, ids[0], "out")).at(-1)!, (await loadThread(receiver, ids[1], "in")).at(-1)!];
    const [{ id }] = await read();
    expect(await reactToMessage(receiver, "in", id, "❤️")).toMatchObject({ ok: expect.any(String) });
    expect(await reactToMessage(giver, "out", id, "👍")).toMatchObject({ ok: expect.any(String) }); // my own message works too
    expect(await read()).toMatchObject([{ myReaction: "👍", theirReaction: "❤️" }, { myReaction: "❤️", theirReaction: "👍" }]);

    await reactToMessage(receiver, "in", id, "😂");
    await reactToMessage(giver, "out", id, null);
    expect(await read()).toMatchObject([{ myReaction: null, theirReaction: "😂" }, { myReaction: "😂", theirReaction: null }]);

    // The stranger has two threads of their own, but this message is in neither. The receiver's other role does not reach it either.
    for (const [access, role] of [[stranger, "out"], [stranger, "in"], [receiver, "out"], [giver, "in"]] as const) {
      expect((await reactToMessage(access, role, id, "😢")).error).toBeDefined();
    }
    expect((await reactToMessage(receiver, "in", id, "<b>" as Reaction)).error).toBeDefined();
    expect((await reactToMessage(receiver, "in", "pas-un-uuid", "❤️")).error).toBeDefined();
    expect((await read())[1]).toMatchObject({ myReaction: "😂", theirReaction: null });
  });

  it("limite le nombre d’images par conversation sans bloquer le texte", async () => {
    await sql.insert(schema.message).values(Array.from({ length: MAX_THREAD_IMAGES }, () => ({
      giverId: ids[1], fromGiver: true, body: "", imageWidth: 1, imageHeight: 1,
    })));
    expect((await sendMessage(receiver, "out", form("", jpeg(10, 10)))).error).toContain("images");
    expect(await sendMessage(receiver, "out", form("Encore un mot"))).toMatchObject({ ok: "Envoyé." });
  });
});
