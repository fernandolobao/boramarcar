ALTER TABLE "cards" ADD COLUMN "power" text;--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "toughness" text;--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "keywords" text[];--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "arcana_tags" text[];--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "arcana_tags_checked_at" timestamp with time zone;