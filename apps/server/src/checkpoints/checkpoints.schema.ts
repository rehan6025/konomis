import { z } from "zod";

export const agentHarnessSchema = z.enum([
  "antigravity",
  "codex",
  "claude",
  "cursor",
]);

export const createCheckpointSchema = z.object({
  repoUrl: z.string().trim().min(1),
  branch: z.string().trim().min(1).max(128),
  worktreeKey: z.string().trim().min(1).max(64).optional().default("main"),
  commitSha: z.string().trim().min(7).max(40).optional(),
  dirtyFiles: z.array(z.string()).optional().default([]),
  deviceName: z.string().trim().min(1).max(128),
  agentHarness: agentHarnessSchema,
  workingGoal: z.string().trim().min(1),
  failedAttempts: z.array(z.string()).optional().default([]),
  nextSteps: z.array(z.string()).optional().default([]),
  touchedSymbols: z.array(z.string()).optional().default([]),
  summary: z.string().trim().optional(),
});

export const latestCheckpointQuerySchema = z.object({
  repoUrl: z.string().trim().min(1),
  branch: z.string().trim().min(1).max(128),
  worktreeKey: z.string().trim().min(1).max(64).optional().default("main"),
});

export type CreateCheckpointInput = z.infer<typeof createCheckpointSchema>;
export type LatestCheckpointQuery = z.infer<typeof latestCheckpointQuerySchema>;
