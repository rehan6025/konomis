DROP INDEX "idx_checkpoints_repo_branch_created";--> statement-breakpoint
ALTER TABLE "session_checkpoints" ADD COLUMN "short_id" varchar(16) NOT NULL;--> statement-breakpoint
ALTER TABLE "session_checkpoints" ADD COLUMN "worktree_key" varchar(64) DEFAULT 'main' NOT NULL;--> statement-breakpoint
ALTER TABLE "session_checkpoints" ADD COLUMN "commit_sha" varchar(40);--> statement-breakpoint
ALTER TABLE "session_checkpoints" ADD COLUMN "dirty_files" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "session_checkpoints" ADD COLUMN "superseded_by" integer;--> statement-breakpoint
ALTER TABLE "session_checkpoints" ADD CONSTRAINT "session_checkpoints_superseded_by_session_checkpoints_id_fk" FOREIGN KEY ("superseded_by") REFERENCES "public"."session_checkpoints"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_checkpoints_repo_branch_created" ON "session_checkpoints" USING btree ("repository_id","branch","worktree_key","created_at");