import type { AgentHarness } from "@konomis/shared";
import {
  type AnyPgColumn,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

export const repositories = pgTable(
  "repositories",
  {
    id: serial("id").primaryKey(),
    ownerId: varchar("owner_id", { length: 128 }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    remoteUrl: text("remote_url").notNull(),
    defaultBranch: varchar("default_branch", { length: 64 }).default("main").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("uq_repo_owner_url").on(table.ownerId, table.remoteUrl),
  ],
);

export const sessionCheckpoints = pgTable(
  "session_checkpoints",
  {
    id: serial("id").primaryKey(),
    shortId: varchar("short_id", { length: 16 }).notNull(),
    repositoryId: integer("repository_id")
      .notNull()
      .references(() => repositories.id, { onDelete: "cascade" }),
    branch: varchar("branch", { length: 128 }).notNull(),
    worktreeKey: varchar("worktree_key", { length: 64 }).default("main").notNull(),
    commitSha: varchar("commit_sha", { length: 40 }),
    dirtyFiles: jsonb("dirty_files").$type<string[]>().default([]).notNull(),
    deviceName: varchar("device_name", { length: 128 }).notNull(),
    agentHarness: varchar("agent_harness", { length: 64 }).$type<AgentHarness>().notNull(),
    workingGoal: text("working_goal").notNull(),
    failedAttempts: jsonb("failed_attempts").$type<string[]>().default([]).notNull(),
    nextSteps: jsonb("next_steps").$type<string[]>().default([]).notNull(),
    touchedSymbols: text("touched_symbols").array().default([]).notNull(),
    summary: text("summary"),
    supersededBy: integer("superseded_by").references(
      (): AnyPgColumn => sessionCheckpoints.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_checkpoints_repo_branch_created").on(
      table.repositoryId,
      table.branch,
      table.worktreeKey,
      table.createdAt,
    ),
  ],
);

export type Repository = typeof repositories.$inferSelect;
export type NewRepository = typeof repositories.$inferInsert;
export type SessionCheckpoint = typeof sessionCheckpoints.$inferSelect;
export type NewSessionCheckpoint = typeof sessionCheckpoints.$inferInsert;
