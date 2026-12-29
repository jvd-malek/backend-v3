ALTER TABLE "course_progress" ADD COLUMN "completed_at" timestamp;--> statement-breakpoint
ALTER TABLE "course_progress" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "course_progress" DROP COLUMN IF EXISTS "watched_seconds";--> statement-breakpoint
ALTER TABLE "course_progress" ADD CONSTRAINT "uq_progress_user_session" UNIQUE("user_id","session_id");