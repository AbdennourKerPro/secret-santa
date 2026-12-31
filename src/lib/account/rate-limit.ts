import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { accountRateLimit, db } from "@/db";
import { hashToken } from "@/lib/tokens";

type Limit = { key: string; max: number; minutes: number };

/** Counts one use against every limit at once. False as soon as one of them is exceeded. */
async function allow(limits: Limit[]) {
  const rules = new Map(limits.map((limit) => [hashToken(limit.key), limit]));
  const rows = await db().insert(accountRateLimit).values([...rules].map(([key, { minutes }]) => ({
    key, count: 1, expiresAt: new Date(Date.now() + minutes * 60_000),
  }))).onConflictDoUpdate({
    target: accountRateLimit.key,
    set: {
      count: sql`case when ${accountRateLimit.expiresAt} <= now() then 1 else least(${accountRateLimit.count} + 1, 1000) end`,
      expiresAt: sql`case when ${accountRateLimit.expiresAt} <= now() then excluded.expires_at else ${accountRateLimit.expiresAt} end`,
    },
  }).returning({ key: accountRateLimit.key, count: accountRateLimit.count });
  return rows.every((row) => row.count <= rules.get(row.key)!.max);
}

const DAY = 24 * 60;

export async function allowAttempt(kind: "login" | "mail" | "confirm", email: string) {
  // On Vercel this header is set by the platform. Other installations share an origin bucket.
  const source = process.env.VERCEL ? (await headers()).get("x-vercel-forwarded-for")?.split(",")[0]?.trim() : undefined;
  const max = kind === "mail" ? 4 : 12;
  const origin = `${kind}:origin:${source ?? "default"}`;
  const address = `${kind}:email:${email}`;
  const limits = [{ key: origin, max: max * 8, minutes: 15 }, { key: address, max, minutes: 15 }];
  if (kind === "mail") limits.push({ key: `${origin}:day`, max: 60, minutes: DAY }, { key: `${address}:day`, max: 10, minutes: DAY });
  return allow(limits);
}

/** What one account, address or participant can trigger in a day: nobody can use the site to send bulk mail. */
export const DAILY = { event: 5, invitation: 60, invited: 5, reminder: 3 } as const;

export function allowDaily(kind: keyof typeof DAILY, subject: string) {
  return allow([{ key: `daily:${kind}:${subject}`, max: DAILY[kind], minutes: DAY }]);
}
