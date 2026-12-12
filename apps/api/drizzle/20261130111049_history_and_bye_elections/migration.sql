ALTER TABLE "party" DROP CONSTRAINT "party_abbreviation_unique";--> statement-breakpoint
ALTER TABLE "candidacy" ADD COLUMN "source_page" integer;--> statement-breakpoint
ALTER TABLE "constituency" ADD COLUMN "source_page" integer;--> statement-breakpoint
ALTER TABLE "election" ADD COLUMN "term_election_id" text;--> statement-breakpoint
ALTER TABLE "party" ADD COLUMN "key" text;--> statement-breakpoint
-- Before this migration every party has an abbreviation (see party-identity.ts for the key format).
UPDATE "party" SET "key" = 'abbr:' || upper("abbreviation");--> statement-breakpoint
ALTER TABLE "party" ALTER COLUMN "key" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "party" ADD COLUMN "source_page" integer;--> statement-breakpoint
ALTER TABLE "party" ALTER COLUMN "abbreviation" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "party" ADD CONSTRAINT "party_key_unique" UNIQUE("key");--> statement-breakpoint
CREATE INDEX "election_term_idx" ON "election" ("term_election_id");--> statement-breakpoint
ALTER TABLE "election" ADD CONSTRAINT "election_term_election_id_election_id_fkey" FOREIGN KEY ("term_election_id") REFERENCES "election"("id");--> statement-breakpoint
ALTER TABLE "election" ADD CONSTRAINT "election_bye_has_term" CHECK (("kind" = 'bye') = ("term_election_id" is not null));--> statement-breakpoint
ALTER TABLE "party" ADD CONSTRAINT "party_has_abbreviation_or_name" CHECK ("abbreviation" is not null or "name_en" is not null);