ALTER TABLE "schools" ADD COLUMN "show_student_results" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "pin_enc" text;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "label" text;