import { z } from "zod";

const text = (max: number) => z.string().trim().min(1, "Champ requis").max(max, `${max} caractères maximum`);
/** Names appear in the mails we send to strangers: a web address there would turn the site into a spam relay. */
const LINK = /:\/\/|www\.|[\p{L}\d-]{2,}\.[a-z]{2,}/iu;
const title = (max: number) => text(max).refine((value) => !LINK.test(value), "Pas d’adresse de site ici");
export const emailSchema = z.string().trim().toLowerCase().email("Adresse e-mail invalide").max(200);

export const MIN_PARTICIPANTS = 3;
export const MAX_PARTICIPANTS = 100;

export const createSantaSchema = z.object({
  name: title(80),
  exchangeDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide")
    .refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), "Date invalide"),
  budget: z.coerce.number().int("Budget entier").min(1, "Budget minimum : 1").max(10000, "Budget maximum : 10 000"),
  message: z.string().trim().max(500, "500 caractères maximum").default(""),
  organizerName: title(60),
  organizerEmail: emailSchema,
  organizerPlays: z.boolean().default(false),
});

export const eventSchema = createSantaSchema.pick({ name: true, exchangeDate: true, budget: true, message: true });

export const participantSchema = z.object({ name: title(60), email: emailSchema });

export const MAX_MESSAGE = 500;
export const MAX_THREAD_MESSAGES = 200;
export const MAX_THREAD_IMAGES = 50;

/** What a message can be answered with. Removing one only stops new uses: it stays visible where it was given. */
export const REACTIONS = ["❤️", "👍", "😂", "😮", "😢", "🎅"] as const;
export type Reaction = (typeof REACTIONS)[number];

export const wishlistSchema = z.object({ content: z.string().trim() });
export const messageSchema = z.object({ body: text(MAX_MESSAGE) });
/** The text is optional once a picture comes with it. */
export const captionSchema = z.object({ body: z.string().trim().max(MAX_MESSAGE, `${MAX_MESSAGE} caractères maximum`) });

export type FieldErrors = Record<string, string[] | undefined>;

export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    (out[key] ??= []).push(issue.message);
  }
  return out;
}
