import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { accountMail, appUrl, invitationMail, sendMail } from "@/lib/mail";

export type Invitation = Omit<Parameters<typeof invitationMail>[0], "url" | "hasAccount">;

export async function sendAccountMail(email: string, kind: "activate" | "reset" | "login", path: string, idempotencyKey?: string, invitation?: Invitation) {
  const capture = process.env.ACCOUNT_MAIL_CAPTURE_DIR;
  const url = new URL(path, appUrl());
  if (process.env.NODE_ENV === "production" && (url.protocol !== "https:" || !process.env.RESEND_API_KEY || !process.env.APP_URL)) {
    throw new Error("Configuration des e-mails de compte incomplète");
  }
  const content = invitation ? invitationMail({ ...invitation, url: url.toString(), hasAccount: kind === "login" }) : accountMail(kind, url.toString());
  if (process.env.NODE_ENV !== "production" && !process.env.RESEND_API_KEY) {
    if (!capture) throw new Error("Transport e-mail de compte manquant");
    await mkdir(capture, { recursive: true, mode: 0o700 });
    const file = join(capture, randomUUID());
    const options = { flag: "wx", mode: 0o600 };
    await writeFile(`${file}.json`, JSON.stringify({ to: email, ...content }), options);
    await writeFile(`${file}.html`, content.html, options);
    return;
  }
  await sendMail({ to: email, ...content, idempotencyKey });
}
