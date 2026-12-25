ALTER TABLE "repositories" DROP CONSTRAINT "repositories_remote_url_unique";--> statement-breakpoint
ALTER TABLE "repositories" ADD COLUMN "owner_id" varchar(128) NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_repo_owner_url" ON "repositories" USING btree ("owner_id","remote_url");