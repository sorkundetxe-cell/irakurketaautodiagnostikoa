CREATE TYPE "public"."school_ownership" AS ENUM('PUBLIKOA', 'ITUNPEKOA', 'PRIBATUA');--> statement-breakpoint
ALTER TABLE "invitations" ALTER COLUMN "email" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "schools" ADD COLUMN "ownership" "school_ownership";--> statement-breakpoint
ALTER TABLE "schools" ADD COLUMN "territory" text;