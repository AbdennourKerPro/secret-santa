import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";
import { accountsEnabled, UUID } from "@/lib/account/config";
import { approveHistorical, cleanupAccounts, deliverInvitation, previewMigration } from "@/lib/account/invitations";
import { emailSchema } from "@/lib/validation";

async function main() {
  if (existsSync(".env.local")) loadEnvFile(".env.local");
  const [command, event, ...args] = process.argv.slice(2);
  if (command === "cleanup" && !event) {
    const [sessions, liens, limites] = await cleanupAccounts();
    console.log({ sessions, liens, limites });
    return;
  }
  if (!event || !UUID.test(event)) throw new Error("Indique l’UUID du Secret Santa.");
  if (command === "preview" && !args.length) {
    const rows = await previewMigration(event);
    console.table(rows.map(({ participantId, delivery, ...row }) => ({
      ...row, participation: !!participantId, livraison: delivery?.status ?? "—",
      expiration: delivery?.expiresAt.toISOString() ?? "—",
    })));
    console.log({
      adresses: rows.length,
      comptesExistants: rows.filter((row) => row.existingAccount).length,
      adressesBloquees: rows.filter((row) => row.reasons.length).length,
      rolesRestants: rows.reduce((count, row) => count + Number(row.organizer && !row.organizerLinked)
        + row.playerCount - Number(row.participantLinked), 0),
    });
    return;
  }
  if ((command !== "approve" && command !== "invite") || !args.length) {
    throw new Error("Commandes disponibles : preview <UUID>, approve <UUID> <adresse...> ou invite <UUID> <adresse...> [--resend].");
  }
  const send = command === "invite";
  if (send && !accountsEnabled()) throw new Error("Active SANTA_ACCOUNTS=pilot ou on pour inviter.");
  const emails = [...new Set(args.filter((arg) => !send || arg !== "--resend").map((arg) => emailSchema.parse(arg)))];
  if (!emails.length) throw new Error("Indique au moins une adresse validée.");
  const rows = await previewMigration(event);
  for (const email of emails) {
    if (!rows.some((row) => row.email === email && !row.reasons.length)) {
      throw new Error("Au moins une adresse est hors périmètre, ambiguë ou liée à un autre compte.");
    }
  }
  for (const email of emails) {
    if (!await approveHistorical(event, email)) throw new Error("Le périmètre a changé. Relance la prévisualisation.");
    if (!send) {
      console.log(`${email} : autorisée. Demande le lien depuis « Activer mon compte ».`);
      continue;
    }
    const status = await deliverInvitation(event, email, args.includes("--resend"));
    console.log(email, status);
    if (status === "failed") process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  // Drizzle's errors include bound values. Keep connection details and secrets out of the console.
  console.error(error instanceof Error && !error.cause && !error.message.includes("query:")
    ? error.message : "La commande a échoué. Vérifie la connexion et les migrations.");
  process.exitCode = 1;
});
