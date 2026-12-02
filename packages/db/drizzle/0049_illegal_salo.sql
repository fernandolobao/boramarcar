ALTER TABLE "cards" ADD COLUMN IF NOT EXISTS "power" text;--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN IF NOT EXISTS "toughness" text;--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN IF NOT EXISTS "keywords" text[];--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN IF NOT EXISTS "arcana_tags" text[];--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN IF NOT EXISTS "arcana_tags_checked_at" timestamp with time zone;