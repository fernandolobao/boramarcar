CREATE TABLE "card_translations" (
	"oracle_id" text NOT NULL,
	"lang" text NOT NULL,
	"scryfall_id" text NOT NULL,
	"released_at" text DEFAULT '' NOT NULL,
	"name" text NOT NULL,
	"type_line" text,
	"text" text,
	"faces" jsonb,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "card_translations_oracle_id_lang_pk" PRIMARY KEY("oracle_id","lang")
);
