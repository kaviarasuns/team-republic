ALTER TABLE "candidacy" ADD COLUMN "source_page" integer;--> statement-breakpoint
ALTER TABLE "constituency" ADD COLUMN "source_page" integer;--> statement-breakpoint
ALTER TABLE "election" ADD COLUMN "term_election_id" text;--> statement-breakpoint
ALTER TABLE "party" ADD COLUMN "source_page" integer;--> statement-breakpoint
ALTER TABLE "party" ALTER COLUMN "abbreviation" DROP NOT NULL;--> statement-breakpoint
CREATE INDEX "election_term_idx" ON "election" ("term_election_id");--> statement-breakpoint
CREATE UNIQUE INDEX "party_name_only_unique" ON "party" ("name_en") WHERE "abbreviation" is null;--> statement-breakpoint
ALTER TABLE "election" ADD CONSTRAINT "election_term_election_id_election_id_fkey" FOREIGN KEY ("term_election_id") REFERENCES "election"("id");--> statement-breakpoint
ALTER TABLE "election" ADD CONSTRAINT "election_bye_has_term" CHECK (("kind" = 'bye') = ("term_election_id" is not null));--> statement-breakpoint
ALTER TABLE "party" ADD CONSTRAINT "party_has_abbreviation_or_name" CHECK ("abbreviation" is not null or "name_en" is not null);