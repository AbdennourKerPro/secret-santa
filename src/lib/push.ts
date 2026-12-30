import { createECDH } from "node:crypto";
import { and, eq, gt, or } from "drizzle-orm";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { z } from "zod";
import { accountSession, db, pushKey, pushSubscription } from "@/db";
import { inTransaction } from "@/db/transaction";
import { accountsEnabled } from "@/lib/account/config";

export type Notice = { title: string; body: string; url: string; tag: string };

const THREE_DAYS = 3 * 24 * 60 * 60;
const bytes = (length: number) => z.string().max(200).regex(/^[A-Za-z0-9_-]+$/)
  .refine((value) => Buffer.from(value, "base64url").length === length);

/** Our server posts to this address, so only the browsers' own notification services are accepted. */
function isPushService(value: string) {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname, port, username } = new URL(value);
  return protocol === "https:" && !port && !username && (hostname === "fcm.googleapis.com"
    || /\.(?:push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(hostname));
}

export const subscriptionSchema = z.object({
  endpoint: z.string().max(2000).refine(isPushService),
  keys: z.object({ p256dh: bytes(65), auth: bytes(16) }),
});
export type Subscription = z.infer<typeof subscriptionSchema>;

let savedKeys: { publicKey: string; privateKey: string } | undefined;

/** Reads the signing key, or creates it the very first time. */
export async function pushKeys() {
  if (savedKeys) return savedKeys;
  const read = () => db().select({ privateKey: pushKey.privateKey }).from(pushKey);
  let [row] = await read();
  if (!row) {
    await db().insert(pushKey).values({ privateKey: generateVAPIDKeys().privateKey }).onConflictDoNothing();
    [row] = await read(); // another visit may have created it first: everyone uses the stored one
  }
  const pair = createECDH("prime256v1");
  pair.setPrivateKey(Buffer.from(row.privateKey, "base64url"));
  return savedKeys = { privateKey: row.privateKey, publicKey: pair.getPublicKey("base64url") };
}

export async function saveSubscription(sessionHash: string, { endpoint, keys }: Subscription) {
  await inTransaction(async (tx) => {
    // One subscription per session, and a phone only ever belongs to the last account that enabled it.
    await tx.delete(pushSubscription).where(or(eq(pushSubscription.sessionHash, sessionHash), eq(pushSubscription.endpoint, endpoint)));
    await tx.insert(pushSubscription).values({ sessionHash, endpoint, ...keys });
  });
}

export async function removeSubscription(sessionHash: string) {
  await db().delete(pushSubscription).where(eq(pushSubscription.sessionHash, sessionHash));
}

async function deliver(target: typeof pushSubscription.$inferSelect, notice: Notice) {
  const subject = process.env.APP_URL?.startsWith("https:") ? process.env.APP_URL : "https://santa.abdennour.tech";
  try {
    await sendNotification(
      { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
      JSON.stringify(notice),
      { vapidDetails: { subject, ...await pushKeys() }, TTL: THREE_DAYS, urgency: "high", timeout: 8000 },
    );
    return true;
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    // 404 and 410: the app was removed or notifications were turned off on that phone.
    if (status === 404 || status === 410) await db().delete(pushSubscription).where(eq(pushSubscription.endpoint, target.endpoint));
    else console.error("Notification refusée", status ?? "réseau"); // the full error contains the phone's private address
    return false;
  }
}

/** Never throws. True when at least one phone's notification service accepted it: otherwise, send a mail. */
export async function notifyAccount(accountId: string | null | undefined, notice: Notice) {
  if (!accountId || !accountsEnabled()) return false;
  try {
    const targets = await db().select({ target: pushSubscription }).from(pushSubscription)
      .innerJoin(accountSession, eq(accountSession.tokenHash, pushSubscription.sessionHash))
      .where(and(eq(accountSession.accountId, accountId), gt(accountSession.expiresAt, new Date())));
    return (await Promise.all(targets.map(({ target }) => deliver(target, notice)))).includes(true);
  } catch {
    console.error("Notifications non envoyées");
    return false;
  }
}

export async function notifySession(sessionHash: string, notice: Notice) {
  const [target] = await db().select().from(pushSubscription).where(eq(pushSubscription.sessionHash, sessionHash));
  return !!target && deliver(target, notice);
}
