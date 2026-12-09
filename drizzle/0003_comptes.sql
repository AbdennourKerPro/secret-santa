CREATE TABLE "account" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"verified_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "account_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "account_invitation" (
	"santa_id" uuid NOT NULL,
	"email" text NOT NULL,
	"organizer" boolean DEFAULT false NOT NULL,
	"participant_id" uuid,
	CONSTRAINT "account_invitation_santa_id_email_pk" PRIMARY KEY("santa_id","email")
);
--> statement-breakpoint
CREATE TABLE "account_link" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token_hash" text NOT NULL,
	"email" text NOT NULL,
	"purpose" text NOT NULL,
	"account_id" uuid,
	"return_to" text,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	CONSTRAINT "account_link_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "account_rate_limit" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account_session" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invitation_delivery" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"santa_id" uuid NOT NULL,
	"email" text NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"sent_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "participant" ADD COLUMN "account_id" uuid;--> statement-breakpoint
ALTER TABLE "santa" ADD COLUMN "organizer_account_id" uuid;--> statement-breakpoint
ALTER TABLE "account_invitation" ADD CONSTRAINT "account_invitation_santa_id_santa_id_fk" FOREIGN KEY ("santa_id") REFERENCES "public"."santa"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_invitation" ADD CONSTRAINT "account_invitation_participant_id_participant_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participant"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_link" ADD CONSTRAINT "account_link_account_id_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."account"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_session" ADD CONSTRAINT "account_session_account_id_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."account"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation_delivery" ADD CONSTRAINT "invitation_delivery_scope_fk" FOREIGN KEY ("santa_id","email") REFERENCES "public"."account_invitation"("santa_id","email") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_invitation_email_idx" ON "account_invitation" USING btree ("email");--> statement-breakpoint
CREATE INDEX "account_link_email_idx" ON "account_link" USING btree ("email","purpose","expires_at");--> statement-breakpoint
CREATE INDEX "account_rate_limit_expiry_idx" ON "account_rate_limit" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "account_session_account_idx" ON "account_session" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "account_session_expiry_idx" ON "account_session" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "invitation_delivery_scope_idx" ON "invitation_delivery" USING btree ("santa_id","email","created_at");--> statement-breakpoint
ALTER TABLE "participant" ADD CONSTRAINT "participant_account_id_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."account"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "santa" ADD CONSTRAINT "santa_organizer_account_id_account_id_fk" FOREIGN KEY ("organizer_account_id") REFERENCES "public"."account"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "participant_account_idx" ON "participant" USING btree ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "participant_event_account_idx" ON "participant" USING btree ("santa_id","account_id");--> statement-breakpoint
CREATE INDEX "santa_organizer_account_idx" ON "santa" USING btree ("organizer_account_id");