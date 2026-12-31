"use server";

import { redirect } from "next/navigation";
import { participant, santa } from "@/db";
import { inTransaction } from "@/db/transaction";
import { accountHomeEnabled, organizerPath } from "@/lib/account/config";
import { allowDaily, DAILY } from "@/lib/account/rate-limit";
import { currentAccount } from "@/lib/account/session";
import { appUrl, organizerMail, sendMail } from "@/lib/mail";
import { hashToken, newToken } from "@/lib/tokens";
import { createSantaSchema, fieldErrors, type FieldErrors } from "@/lib/validation";

export type CreateState = { error?: string; errors?: FieldErrors; values?: Record<string, string> };

export async function createSanta(_prev: CreateState, formData: FormData): Promise<CreateState> {
  const owner = await currentAccount();
  if (accountHomeEnabled() && !owner) redirect("/compte/inscription");
  const raw = Object.fromEntries(
    ["name", "exchangeDate", "budget", "message", "organizerName", "organizerEmail"].map((k) => [k, String(formData.get(k) ?? "")]),
  );
  if (owner) raw.organizerEmail = owner.email;
  const parsed = createSantaSchema.safeParse({ ...raw, organizerPlays: formData.get("organizerPlays") === "on" });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: raw };
  const d = parsed.data;

  if (!await allowDaily("event", owner?.id ?? d.organizerEmail)) {
    return { error: `Tu as déjà créé ${DAILY.event} Secret Santa aujourd’hui. Réessaie demain.`, values: raw };
  }

  const token = newToken();
  const created = await inTransaction(async (tx) => {
    const [event] = await tx.insert(santa).values({
      name: d.name, exchangeDate: d.exchangeDate, budget: d.budget, message: d.message,
      organizerName: d.organizerName, organizerEmail: d.organizerEmail, organizerTokenHash: hashToken(token),
      organizerAccountId: owner?.id,
    }).returning({ id: santa.id });

    if (d.organizerPlays) {
      await tx.insert(participant).values({ santaId: event.id, name: d.organizerName, email: d.organizerEmail, accountId: owner?.id });
    }
    return event;
  });
  const path = owner ? organizerPath(created.id) : "/orga/" + token;
  try {
    await sendMail({ to: d.organizerEmail, ...organizerMail({ santaName: d.name, url: appUrl() + path, accountAccess: !!owner }) });
  } catch (e) {
    console.error("Mail organisateur non envoyé", e);
  }
  redirect(path);
}
