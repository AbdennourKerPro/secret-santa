import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { accountRateLimit, db } from "@/db";
import { hashToken } from "@/lib/tokens";

export async function allowAttempt(kind: "login" | "mail" | "confirm", email: string) {
  // On Vercel this header is set by the platform. Other installations share an origin bucket.
  const source = process.env.VERCEL ? (await headers()).get("x-vercel-forwarded-for")?.split(",")[0]?.trim() : undefined;
  const originKey = hashToken(`${kind}:origin:${source ?? "default"}`);
  const emailKey = hashToken(`${kind}:email:${email}`);
  const expiresAt = new Date(Date.now() + 15 * 60_000);
  const limit = kind === "mail" ? 4 : 12;
  const rows = await db().insert(accountRateLimit).values([
    { key: originKey, count: 1, expiresAt }, { key: emailKey, count: 1, expiresAt },
  ]).onConflictDoUpdate({
    target: accountRateLimit.key,
    set: {
      count: sql`case when ${accountRateLimit.expiresAt} <= now() then 1 else least(${accountRateLimit.count} + 1, 1000) end`,
      expiresAt: sql`case when ${accountRateLimit.expiresAt} <= now() then excluded.expires_at else ${accountRateLimit.expiresAt} end`,
    },
  }).returning({ key: accountRateLimit.key, count: accountRateLimit.count });
  return rows.every((row) => row.count <= (row.key === emailKey ? limit : limit * 8));
}
