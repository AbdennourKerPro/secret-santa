"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { account, accountLink, db } from "@/db";
import { inTransaction } from "@/db/transaction";
import { accountsEnabled, loginPath, safeReturn } from "@/lib/account/config";
import { deleteAccount } from "@/lib/account/deletion";
import { cleanupAccounts } from "@/lib/account/invitations";
import { sendAccountMail } from "@/lib/account/mail";
import { hashPassword, validNewPassword, verifyPassword } from "@/lib/account/password";
import { allowAttempt } from "@/lib/account/rate-limit";
import { clearSession, currentAccount, sessionSecret, setSession } from "@/lib/account/session";
import { completeLink, LINK_AGE, linkBySecret, lockEmail, newSession, type Purpose } from "@/lib/account/store";
import { hashToken, newToken } from "@/lib/tokens";
import { emailSchema } from "@/lib/validation";

export type FormState = { error?: string; notice?: string; email?: string };

export async function login(next: string, _state: FormState, form: FormData): Promise<FormState> {
  const error = "Connexion impossible. Vérifie tes identifiants ou réessaie dans quelques minutes.";
  const email = emailSchema.safeParse(form.get("email"));
  const password = form.get("password");
  if (!accountsEnabled() || !email.success || typeof password !== "string") return { error };
  if (!await allowAttempt("login", email.data)) return { error, email: email.data };
  const [owner] = await db().select().from(account).where(eq(account.email, email.data));
  const matches = await verifyPassword(password, owner?.passwordHash);
  if (!matches || !owner) return { error, email: email.data };

  const previous = await sessionSecret();
  const session = await inTransaction(async (tx) => {
    await lockEmail(tx, email.data);
    const [current] = await tx.select().from(account).where(eq(account.id, owner.id));
    if (current?.passwordHash !== owner.passwordHash) return;
    return newSession(tx, owner.id, previous);
  });
  if (!session) return { error, email: email.data };
  await setSession(session);
  redirect(safeReturn(next));
}

export async function requestLink(mode: "create" | "reset", _state: FormState, form: FormData): Promise<FormState> {
  const notice = "Si cette adresse peut recevoir un lien, il arrive dans un instant. Ouvre-le pour continuer.";
  if (!accountsEnabled()) return { error: "Les comptes sont temporairement indisponibles." };
  const email = emailSchema.safeParse(form.get("email"));
  if (!email.success) return { error: "Saisis une adresse e-mail valide." };
  if (!await allowAttempt("mail", email.data)) return { notice };

  after(async () => {
    try {
      const delivery = await inTransaction(async (tx) => {
        await lockEmail(tx, email.data);
        const [owner] = await tx.select({ id: account.id }).from(account).where(eq(account.email, email.data));
        if (mode === "reset" && !owner) return;

        if (mode === "create" && owner) return { kind: "login", path: loginPath("/mes-secret-santa") } as const;
        // Creating an account also attaches the events this address was invited to.
        const kind = mode === "reset" ? "reset" : "activate";
        const secret = newToken();
        await tx.insert(accountLink).values({
          tokenHash: hashToken(secret), purpose: kind, email: email.data,
          accountId: kind === "reset" ? owner.id : null,
          expiresAt: new Date(Date.now() + LINK_AGE[kind]),
        });
        return { kind, path: `/compte/${kind}#${secret}` } as const;
      });
      if (delivery) await sendAccountMail(email.data, delivery.kind, delivery.path);
    } catch {
      console.error("Impossible de traiter une demande de lien de compte.");
    }
    // Expired sessions, links and counters are of no use: they leave as new requests come in.
    await cleanupAccounts().catch(() => console.error("Nettoyage des accès expirés impossible."));
  });
  return { notice };
}

export async function inspectLink(purpose: Purpose, secret: string) {
  if (!accountsEnabled() || (purpose !== "activate" && purpose !== "reset")) return null;
  const link = await linkBySecret(secret, purpose);
  return link ? { email: link.email } : null;
}

export async function confirmLink(purpose: Purpose, secret: string, _state: FormState, form: FormData): Promise<FormState> {
  const error = "Ce lien a expiré ou a déjà été utilisé. Demande un nouveau lien.";
  if (!accountsEnabled()) return { error };
  const password = form.get("password");
  if (typeof password !== "string" || !validNewPassword(password)) {
    return { error: "Choisis au moins 12 caractères (1 024 octets au maximum)." };
  }
  if (password !== form.get("confirmation")) return { error: "Les mots de passe doivent être identiques." };
  const link = await linkBySecret(secret, purpose);
  if (!link || !await allowAttempt("confirm", link.email)) return { error };
  const result = await completeLink(link, await hashPassword(password), await sessionSecret());
  if (result.status === "expired") return { error };
  if (result.status === "login") redirect(loginPath(safeReturn(link.returnTo)));
  await setSession(result.session);
  redirect(result.next);
}

/** Asks for the password again: an open session on a borrowed phone is not enough to erase everything. */
export async function removeAccount(_state: FormState, form: FormData): Promise<FormState> {
  const owner = await currentAccount();
  if (!owner) redirect("/connexion");
  const password = form.get("password");
  if (!await allowAttempt("login", owner.email)) return { error: "Trop d’essais. Réessaie dans quelques minutes." };
  const [current] = await db().select({ passwordHash: account.passwordHash }).from(account).where(eq(account.id, owner.id));
  if (typeof password !== "string" || !await verifyPassword(password, current?.passwordHash)) return { error: "Mot de passe incorrect. Rien n’a été supprimé." };
  try {
    await deleteAccount(owner);
  } catch (e) {
    console.error("Suppression de compte impossible", e);
    return { error: "La suppression n’a pas marché et rien n’a été effacé. Réessaie dans un instant." };
  }
  await clearSession();
  redirect("/compte/supprime");
}

export async function logout() {
  await clearSession();
  redirect("/connexion");
}
