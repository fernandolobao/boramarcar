CREATE TABLE "live_tables" (
	"id" text PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"started_by" text NOT NULL,
	"player_ids" text[] NOT NULL,
	"format" text NOT NULL,
	"state" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "live_tables" ADD CONSTRAINT "live_tables_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "live_tables" ADD CONSTRAINT "live_tables_started_by_user_id_fk" FOREIGN KEY ("started_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "live_tables_event_idx" ON "live_tables" USING btree ("event_id");