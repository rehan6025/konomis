export type AgentHarness = "antigravity" | "codex" | "claude" | "cursor";

export interface CreateCheckpointDto {
  repoUrl: string;
  branch: string;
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
  createdAt: string;
}

export interface CreateDecisionDto {
  repoUrl: string;
  branch?: string;
  filePath?: string;
  title: string;
  content: string;
}


export interface CheckpointResponse extends CreateCheckpointDto {
  id: number;
  createdAt: string;
}

export interface CreateDecisionDto {
  repoUrl: string;
  branch?: string;
  filePath?: string;
  title: string;
  content: string;
}