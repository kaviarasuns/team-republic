CREATE TABLE "assembly_segment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"constituency_id" uuid NOT NULL,
	"ac_number" integer NOT NULL,
	"ac_name_en" text NOT NULL,
	"electors" integer NOT NULL,
	"nota_votes" integer NOT NULL,
	"source_document_id" uuid NOT NULL,
	"source_sheet" text NOT NULL,
	"source_row" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assembly_segment_seat_unique" UNIQUE("constituency_id","ac_number")
);
--> statement-breakpoint
CREATE TABLE "assembly_segment_vote" (
	"segment_id" uuid,
	"source_row" integer,
	"candidacy_id" uuid,
	"candidate_name_en" text NOT NULL,
	"evm_votes" integer NOT NULL,
	CONSTRAINT "assembly_segment_vote_pkey" PRIMARY KEY("segment_id","source_row")
);
--> statement-breakpoint
CREATE TABLE "parliament_member" (
	"state_code" text,
	"lok_sabha" integer,
	"member_number" integer,
	"constituency_number" integer NOT NULL,
	"name_en" text NOT NULL,
	"party_abbreviation" text NOT NULL,
	"status" text NOT NULL,
	"is_election_winner" boolean NOT NULL,
	"checked_at" timestamp with time zone NOT NULL,
	"source_document_id" uuid NOT NULL,
	CONSTRAINT "parliament_member_pkey" PRIMARY KEY("state_code","lok_sabha","member_number")
);
--> statement-breakpoint
ALTER TABLE "election" ADD COLUMN "house" text DEFAULT 'assembly' NOT NULL;--> statement-breakpoint
CREATE INDEX "assembly_segment_vote_candidacy_idx" ON "assembly_segment_vote" ("candidacy_id");--> statement-breakpoint
ALTER TABLE "assembly_segment" ADD CONSTRAINT "assembly_segment_constituency_id_constituency_id_fkey" FOREIGN KEY ("constituency_id") REFERENCES "constituency"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "assembly_segment" ADD CONSTRAINT "assembly_segment_source_document_id_source_document_id_fkey" FOREIGN KEY ("source_document_id") REFERENCES "source_document"("id");--> statement-breakpoint
ALTER TABLE "assembly_segment_vote" ADD CONSTRAINT "assembly_segment_vote_segment_id_assembly_segment_id_fkey" FOREIGN KEY ("segment_id") REFERENCES "assembly_segment"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "assembly_segment_vote" ADD CONSTRAINT "assembly_segment_vote_candidacy_id_candidacy_id_fkey" FOREIGN KEY ("candidacy_id") REFERENCES "candidacy"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "parliament_member" ADD CONSTRAINT "parliament_member_source_document_id_source_document_id_fkey" FOREIGN KEY ("source_document_id") REFERENCES "source_document"("id");