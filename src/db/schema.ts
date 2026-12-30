import { sql } from "drizzle-orm";
import { boolean, check, customType, foreignKey, index, integer, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid, date } from "drizzle-orm/pg-core";

const time = (name: string) => timestamp(name, { withTimezone: true });

/** Written from base64, so the same query works over Neon's HTTP and WebSocket drivers. Read it back with encode(). */
const bytea = customType<{ data: string }>({
  dataType: () => "bytea",
  toDriver: (base64) => sql`decode(${base64}, 'base64')`,
});

export const account = pgTable("account", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  verifiedAt: time("verified_at").notNull().defaultNow(),
  createdAt: time("created_at").notNull().defaultNow(),
});

export const accountSession = pgTable("account_session", {
  tokenHash: text("token_hash").primaryKey(),
  accountId: uuid("account_id").notNull().references(() => account.id, { onDelete: "cascade" }),
  createdAt: time("created_at").notNull().defaultNow(),
  expiresAt: time("expires_at").notNull(),
}, (t) => [index("account_session_account_idx").on(t.accountId), index("account_session_expiry_idx").on(t.expiresAt)]);

/** One phone or browser that accepts notifications. Tied to its session: signing out also silences it. */
export const pushSubscription = pgTable("push_subscription", {
  sessionHash: text("session_hash").primaryKey().references(() => accountSession.tokenHash, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: time("created_at").notNull().defaultNow(),
});

/** The single key that signs notifications, created on first use. Replacing it cancels every subscription. */
export const pushKey = pgTable("push_key", {
  id: integer("id").primaryKey().default(1),
  privateKey: text("private_key").notNull(),
}, (t) => [check("push_key_single", sql`${t.id} = 1`)]);

export const accountLink = pgTable("account_link", {
  id: uuid("id").primaryKey().defaultRandom(),
  tokenHash: text("token_hash").notNull().unique(),
  email: text("email").notNull(),
  purpose: text("purpose", { enum: ["activate", "reset"] }).notNull(),
  accountId: uuid("account_id").references(() => account.id, { onDelete: "cascade" }),
  returnTo: text("return_to"),
  expiresAt: time("expires_at").notNull(),
  consumedAt: time("consumed_at"),
}, (t) => [index("account_link_email_idx").on(t.email, t.purpose, t.expiresAt)]);

export const accountRateLimit = pgTable("account_rate_limit", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  expiresAt: time("expires_at").notNull(),
}, (t) => [index("account_rate_limit_expiry_idx").on(t.expiresAt)]);

export const santa = pgTable("santa", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  exchangeDate: date("exchange_date").notNull(),
  budget: integer("budget").notNull(),
  currency: text("currency").notNull().default("EUR"),
  message: text("message").notNull().default(""),
  organizerName: text("organizer_name").notNull(),
  organizerEmail: text("organizer_email").notNull(),
  organizerTokenHash: text("organizer_token_hash").notNull().unique(),
  organizerAccountId: uuid("organizer_account_id").references(() => account.id, { onDelete: "set null" }),
  drawnAt: timestamp("drawn_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("santa_organizer_account_idx").on(t.organizerAccountId)]);

export const participant = pgTable(
  "participant",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    santaId: uuid("santa_id").notNull().references(() => santa.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    email: text("email").notNull(),
    tokenHash: text("token_hash").unique(),
    accountId: uuid("account_id").references(() => account.id, { onDelete: "set null" }),
    emailSentAt: timestamp("email_sent_at", { withTimezone: true }),
    openedAt: timestamp("opened_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("participant_santa_idx").on(t.santaId), index("participant_account_idx").on(t.accountId),
    uniqueIndex("participant_event_account_idx").on(t.santaId, t.accountId),
  ],
);

export const accountInvitation = pgTable("account_invitation", {
  santaId: uuid("santa_id").notNull().references(() => santa.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  organizer: boolean("organizer").notNull().default(false),
  participantId: uuid("participant_id").references(() => participant.id, { onDelete: "set null" }),
}, (t) => [primaryKey({ columns: [t.santaId, t.email] }), index("account_invitation_email_idx").on(t.email)]);

export const invitationDelivery = pgTable("invitation_delivery", {
  id: uuid("id").primaryKey().defaultRandom(),
  santaId: uuid("santa_id").notNull(),
  email: text("email").notNull(),
  kind: text("kind", { enum: ["activate", "login"] }).notNull(),
  status: text("status", { enum: ["pending", "failed", "sent"] }).notNull().default("pending"),
  createdAt: time("created_at").notNull().defaultNow(),
  expiresAt: time("expires_at").notNull(),
  sentAt: time("sent_at"),
}, (t) => [
  index("invitation_delivery_scope_idx").on(t.santaId, t.email, t.createdAt),
  foreignKey({ columns: [t.santaId, t.email], foreignColumns: [accountInvitation.santaId, accountInvitation.email],
    name: "invitation_delivery_scope_fk" }).onDelete("cascade"),
]);

export const assignment = pgTable(
  "assignment",
  {
    santaId: uuid("santa_id").notNull().references(() => santa.id, { onDelete: "cascade" }),
    giverId: uuid("giver_id").primaryKey().references(() => participant.id, { onDelete: "cascade" }),
    receiverId: uuid("receiver_id").notNull().references(() => participant.id, { onDelete: "cascade" }),
  },
  (t) => [index("assignment_receiver_idx").on(t.receiverId)],
);

/** A participant's letter to Santa. Readable only by the owner and by the person who drew them. */
export const wishlist = pgTable("wishlist", {
  participantId: uuid("participant_id").primaryKey().references(() => participant.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Anonymous chat between a giver and their receiver. One thread per assignment, keyed by the giver. */
export const message = pgTable(
  "message",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    giverId: uuid("giver_id").notNull().references(() => participant.id, { onDelete: "cascade" }),
    fromGiver: boolean("from_giver").notNull(),
    /** Empty when the message is only a picture. */
    body: text("body").notNull(),
    /** Optional JPEG, already shrunk by the browser. Never select it with the thread: it has its own route. */
    image: bytea("image"),
    imageWidth: integer("image_width"),
    imageHeight: integer("image_height"),
    /** One emoji per person, on any message of their thread. */
    giverReaction: text("giver_reaction"),
    receiverReaction: text("receiver_reaction"),
    /** Set on the message that triggered a notification mail: at most one such mail per day and direction. */
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("message_thread_idx").on(t.giverId, t.createdAt)],
);
