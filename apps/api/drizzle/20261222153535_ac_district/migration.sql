CREATE TABLE "ac_district" (
	"state_code" text,
	"ac_number" integer,
	"from_election_year" integer NOT NULL,
	"ac_name_en" text NOT NULL,
	"ac_name_ta" text NOT NULL,
	"reservation" text NOT NULL,
	"district_number" integer NOT NULL,
	"district_en" text NOT NULL,
	"district_ta" text NOT NULL,
	"source_document_en_id" uuid NOT NULL,
	"source_document_ta_id" uuid NOT NULL,
	"source_row" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ac_district_pkey" PRIMARY KEY("state_code","ac_number")
);
--> statement-breakpoint
ALTER TABLE "ac_district" ADD CONSTRAINT "ac_district_source_document_en_id_source_document_id_fkey" FOREIGN KEY ("source_document_en_id") REFERENCES "source_document"("id");--> statement-breakpoint
ALTER TABLE "ac_district" ADD CONSTRAINT "ac_district_source_document_ta_id_source_document_id_fkey" FOREIGN KEY ("source_document_ta_id") REFERENCES "source_document"("id");