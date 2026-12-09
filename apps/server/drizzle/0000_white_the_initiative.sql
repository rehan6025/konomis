CREATE TABLE "repositories" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"remote_url" text NOT NULL,
	"default_branch" varchar(64) DEFAULT 'main' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "repositories_remote_url_unique" UNIQUE("remote_url")
);
--> statement-breakpoint
CREATE TABLE "session_checkpoints" (
	"id" serial PRIMARY KEY NOT NULL,
	"repository_id" integer NOT NULL,
	"branch" varchar(128) NOT NULL,
	"device_name" varchar(128) NOT NULL,
	"agent_harness" varchar(64) NOT NULL,
	"working_goal" text NOT NULL,
	"failed_attempts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"next_steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"touched_symbols" text[] DEFAULT '{}' NOT NULL,
	"summary" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "session_checkpoints" ADD CONSTRAINT "session_checkpoints_repository_id_repositories_id_fk" FOREIGN KEY ("repository_id") REFERENCES "public"."repositories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_checkpoints_repo_branch_created" ON "session_checkpoints" USING btree ("repository_id","branch","created_at");