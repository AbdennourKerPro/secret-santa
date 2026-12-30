"use server";

import { currentAccount, sessionSecret } from "@/lib/account/session";
import { notifySession, removeSubscription, saveSubscription, subscriptionSchema } from "@/lib/push";
import { hashToken } from "@/lib/tokens";

async function activeSession() {
  const secret = await sessionSecret();
  return secret && await currentAccount() ? hashToken(secret) : undefined;
}

export async function enableNotifications(input: unknown): Promise<boolean> {
  const session = await activeSession();
  const parsed = subscriptionSchema.safeParse(input);
  if (!session || !parsed.success) return false;
  try {
    await saveSubscription(session, parsed.data);
    return true;
  } catch {
    console.error("Abonnement aux notifications non enregistré");
    return false;
  }
}

export async function disableNotifications(): Promise<void> {
  const session = await activeSession();
  if (session) await removeSubscription(session);
}

/** Only ever reaches the phone that asks for it. */
export async function testNotification(): Promise<boolean> {
  const session = await activeSession();
  return !!session && notifySession(session, {
    title: "Ça marche !", body: "Les lutins te préviendront ici.", url: "/mes-secret-santa", tag: "test",
  });
}
