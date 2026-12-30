import { and, eq, gt } from "drizzle-orm";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { cache } from "react";
import { account, accountSession, db } from "@/db";
import { hashToken } from "@/lib/tokens";
import { ACCOUNT_TOKEN, accountsEnabled } from "./config";
import { SESSION_AGE } from "./store";

const COOKIE = "santa-session";

export async function sessionSecret() {
  return (await cookies()).get(COOKIE)?.value;
}

export const currentAccount = cache(async () => {
  if (!accountsEnabled()) return null;
  const secret = await sessionSecret();
  if (!secret || !ACCOUNT_TOKEN.test(secret)) return null;
  // Au préchargement, Next lit déjà le cookie mais interdit l’heure : io() attend la vraie visite.
  await io();
  const [owner] = await db().select({ id: account.id, email: account.email })
    .from(accountSession).innerJoin(account, eq(account.id, accountSession.accountId))
    .where(and(eq(accountSession.tokenHash, hashToken(secret)), gt(accountSession.expiresAt, new Date())));
  return owner ?? null;
});

export async function setSession(session: { secret: string; expiresAt: Date }) {
  (await cookies()).set(COOKIE, session.secret, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
    path: "/", expires: session.expiresAt, maxAge: SESSION_AGE,
  });
}

export async function clearSession() {
  const secret = await sessionSecret();
  if (secret && ACCOUNT_TOKEN.test(secret) && accountsEnabled()) {
    await db().delete(accountSession).where(eq(accountSession.tokenHash, hashToken(secret)));
  }
  (await cookies()).delete(COOKIE);
}
