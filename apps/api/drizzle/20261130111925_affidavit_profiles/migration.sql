ALTER TABLE "affidavit" ADD COLUMN "portal_affidavit_id" text;--> statement-breakpoint
ALTER TABLE "affidavit" ADD COLUMN "criminal_cases_status" text DEFAULT 'unread' NOT NULL;--> statement-breakpoint
ALTER TABLE "affidavit" ADD COLUMN "criminal_cases_page" integer;--> statement-breakpoint
ALTER TABLE "affidavit" ADD COLUMN "origin" text DEFAULT 'parser' NOT NULL;--> statement-breakpoint
ALTER TABLE "affidavit" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE INDEX "affidavit_criminal_case_affidavit_idx" ON "affidavit_criminal_case" ("affidavit_id");--> statement-breakpoint
ALTER TABLE "affidavit" DROP CONSTRAINT "affidavit_candidacy_id_candidacy_id_fkey", ADD CONSTRAINT "affidavit_candidacy_id_candidacy_id_fkey" FOREIGN KEY ("candidacy_id") REFERENCES "candidacy"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "affidavit_criminal_case" DROP CONSTRAINT "affidavit_criminal_case_affidavit_id_affidavit_id_fkey", ADD CONSTRAINT "affidavit_criminal_case_affidavit_id_affidavit_id_fkey" FOREIGN KEY ("affidavit_id") REFERENCES "affidavit"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "affidavit" ADD CONSTRAINT "affidavit_cases_page" CHECK ("criminal_cases_status" <> 'none_declared' or "criminal_cases_page" is not null);