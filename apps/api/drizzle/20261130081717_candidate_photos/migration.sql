CREATE TABLE "candidate_photo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"candidacy_id" uuid NOT NULL,
	"source" text NOT NULL,
	"source_page_url" text NOT NULL,
	"file_url" text NOT NULL,
	"retrieved_at" timestamp with time zone NOT NULL,
	"media_type" text NOT NULL,
	"sha256" text NOT NULL,
	"byte_size" integer NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"storage_key" text NOT NULL,
	"licence_code" text NOT NULL,
	"licence_url" text,
	"author_text" text,
	"credit_text" text NOT NULL,
	"attribution_required" boolean NOT NULL,
	"share_alike" boolean DEFAULT false NOT NULL,
	"modified" boolean DEFAULT false NOT NULL,
	"commercial_ok" text NOT NULL,
	"review_status" text DEFAULT 'auto' NOT NULL,
	"permission_doc_ref" text,
	"takedown_status" text DEFAULT 'none' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "candidate_photo_candidacy_source_unique" UNIQUE("candidacy_id","source")
);
--> statement-breakpoint
CREATE TABLE "eci_affidavit_entry" (
	"candidacy_id" uuid PRIMARY KEY,
	"profile_url" text NOT NULL,
	"photo_url" text,
	"listed_name" text NOT NULL,
	"listed_party" text NOT NULL,
	"listed_constituency" text NOT NULL,
	"checked_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "photo_report" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"candidate_photo_id" uuid,
	"photo_sha256" text NOT NULL,
	"reporter_role" text NOT NULL,
	"reason" text NOT NULL,
	"details" text NOT NULL,
	"contact" text,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "candidate_photo_candidacy_idx" ON "candidate_photo" ("candidacy_id");--> statement-breakpoint
CREATE INDEX "photo_report_photo_idx" ON "photo_report" ("candidate_photo_id");--> statement-breakpoint
CREATE INDEX "photo_report_sha256_idx" ON "photo_report" ("photo_sha256");--> statement-breakpoint
ALTER TABLE "candidate_photo" ADD CONSTRAINT "candidate_photo_candidacy_id_candidacy_id_fkey" FOREIGN KEY ("candidacy_id") REFERENCES "candidacy"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "eci_affidavit_entry" ADD CONSTRAINT "eci_affidavit_entry_candidacy_id_candidacy_id_fkey" FOREIGN KEY ("candidacy_id") REFERENCES "candidacy"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "photo_report" ADD CONSTRAINT "photo_report_candidate_photo_id_candidate_photo_id_fkey" FOREIGN KEY ("candidate_photo_id") REFERENCES "candidate_photo"("id") ON DELETE SET NULL;