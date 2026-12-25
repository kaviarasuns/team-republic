ALTER TABLE "assembly_segment" ADD COLUMN "source_page" integer;--> statement-breakpoint
ALTER TABLE "assembly_segment" ALTER COLUMN "electors" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "assembly_segment" ALTER COLUMN "nota_votes" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "assembly_segment" ALTER COLUMN "source_sheet" DROP NOT NULL;