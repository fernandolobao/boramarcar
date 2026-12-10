CREATE TABLE "card_wants" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"card_name" text NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "share_wanted_cards" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "card_wants" ADD CONSTRAINT "card_wants_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "card_wants_user_card_idx" ON "card_wants" USING btree ("user_id",lower("card_name"));