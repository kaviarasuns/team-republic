CREATE TABLE "assembly_vacancy" (
	"term_election_id" text,
	"constituency_number" integer,
	"member_en" text NOT NULL,
	"reason" text NOT NULL,
	"checked_at" timestamp with time zone NOT NULL,
	"source_document_id" uuid NOT NULL,
	CONSTRAINT "assembly_vacancy_pkey" PRIMARY KEY("term_election_id","constituency_number")
);
--> statement-breakpoint
ALTER TABLE "assembly_vacancy" ADD CONSTRAINT "assembly_vacancy_term_election_id_election_id_fkey" FOREIGN KEY ("term_election_id") REFERENCES "election"("id");--> statement-breakpoint
ALTER TABLE "assembly_vacancy" ADD CONSTRAINT "assembly_vacancy_source_document_id_source_document_id_fkey" FOREIGN KEY ("source_document_id") REFERENCES "source_document"("id");