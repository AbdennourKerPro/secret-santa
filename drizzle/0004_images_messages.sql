ALTER TABLE "message" ADD COLUMN "image" "bytea";--> statement-breakpoint
ALTER TABLE "message" ADD COLUMN "image_width" integer;--> statement-breakpoint
ALTER TABLE "message" ADD COLUMN "image_height" integer;