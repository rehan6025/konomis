export type AgentHarness = "antigravity" | "codex" | "claude" | "cursor";

export interface CreateCheckpointDto {
  repoUrl: string;
  branch: string;
  worktreeKey?: string;
  commitSha?: string;
  dirtyFiles?: string[];
  deviceName: string;
  agentHarness: AgentHarness;
  workingGoal: string;
  failedAttempts?: string[];
  nextSteps?: string[];
  touchedSymbols?: string[];
  summary?: string;
}

export interface CheckpointResponse extends CreateCheckpointDto {
  id: number;
  shortId: string;
  worktreeKey: string;
  dirtyFiles: string[];
  supersededBy?: number;
  createdAt: string;
}

export interface CreateDecisionDto {
  repoUrl: string;
  branch?: string;
  filePath?: string;
  title: string;
  content: string;
}
