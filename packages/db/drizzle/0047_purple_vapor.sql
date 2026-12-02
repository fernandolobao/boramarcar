CREATE TABLE "tournament_table_live" (
	"table_id" text PRIMARY KEY NOT NULL,
	"tournament_id" text NOT NULL,
	"seats" jsonb NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tournament_table_live" ADD CONSTRAINT "tournament_table_live_table_id_tournament_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."tournament_tables"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament_table_live" ADD CONSTRAINT "tournament_table_live_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tournament_table_live" ADD CONSTRAINT "tournament_table_live_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tournament_table_live_tournament_idx" ON "tournament_table_live" USING btree ("tournament_id");