CREATE TABLE "lok_sabha_seat_name" (
	"state_code" text,
	"number" integer,
	"from_election_year" integer NOT NULL,
	"name_en" text NOT NULL,
	"name_ta" text NOT NULL,
	"reservation" text NOT NULL,
	"source_document_en_id" uuid NOT NULL,
	"source_document_ta_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lok_sabha_seat_name_pkey" PRIMARY KEY("state_code","number")
);
--> statement-breakpoint
ALTER TABLE "lok_sabha_seat_name" ADD CONSTRAINT "lok_sabha_seat_name_o3gGCOG6UiFK_fkey" FOREIGN KEY ("source_document_en_id") REFERENCES "source_document"("id");--> statement-breakpoint
ALTER TABLE "lok_sabha_seat_name" ADD CONSTRAINT "lok_sabha_seat_name_z4XTnKR5TsbM_fkey" FOREIGN KEY ("source_document_ta_id") REFERENCES "source_document"("id");