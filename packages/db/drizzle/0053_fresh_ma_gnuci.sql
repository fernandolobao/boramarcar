CREATE TABLE IF NOT EXISTS "card_names" (
	"lang" text NOT NULL,
	"name_key" text NOT NULL,
	"name_en" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "card_names_lang_name_key_pk" PRIMARY KEY("lang","name_key")
);
