import type { CheckpointResponse } from "@konomis/shared";
import type { GitDrift } from "./git-context.provider.js";

export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function formatDriftTag(drift: GitDrift): string {
  if (drift.status === "clean") return "clean";
  if (drift.status === "drifted") {
    return `${drift.commitsAhead} commit${drift.commitsAhead === 1 ? "" : "s"} drift`;
  }
  return "drift unknown";
}

function renderSection(title: string, items?: string[]): string | null {
  if (!items || items.length === 0) return null;
  const bullets = items.map((item) => `- ${item}`).join("\n");
  return `**${title}**\n${bullets}`;
}

export function formatHandoffBody(
  checkpoint: CheckpointResponse,
  drift?: GitDrift,
): string {
  const sections: string[] = [
    `**Goal:** ${checkpoint.workingGoal}`,
    `meta: \`${checkpoint.shortId}\` | repo: \`${checkpoint.repoUrl}\` | branch: \`${checkpoint.branch}\` | worktree: \`${checkpoint.worktreeKey}\` | from: \`${checkpoint.agentHarness}\` (${checkpoint.deviceName})${checkpoint.commitSha ? ` | sha: \`${checkpoint.commitSha.slice(0, 7)}\`` : ""}`,
  ];

  if (drift?.status === "drifted") {
    const files = drift.changedFiles.length
      ? ` — changed: ${drift.changedFiles.join(", ")}`
      : "";
    sections.push(
      `> **Drift warning:** ${drift.commitsAhead} commit${drift.commitsAhead === 1 ? "" : "s"} ahead of checkpoint${files}. Re-check these files before relying on older notes.`,
    );
  } else if (drift?.status === "unknown" && drift.warning) {
    sections.push(`> **Drift note:** ${drift.warning}`);
  }

  if (checkpoint.summary) {
    sections.push(`**Summary:** ${checkpoint.summary}`);
  }

  const optionalBlocks = [
    renderSection("Failed Attempts (Do Not Repeat)", checkpoint.failedAttempts),
    renderSection("Next Steps", checkpoint.nextSteps),
    renderSection("Touched Symbols", checkpoint.touchedSymbols),
    renderSection("Uncommitted Files", checkpoint.dirtyFiles),
  ].filter((block): block is string => block !== null);

  return [...sections, ...optionalBlocks].join("\n\n");
}

export function formatHandoffMarkdown(
  checkpoint: CheckpointResponse,
  drift: GitDrift,
  targetHarness?: string,
): string {
  const body = formatHandoffBody(checkpoint, drift);
  const tokens = estimateTokens(body);
  const route = targetHarness
    ? `${checkpoint.agentHarness} -> ${targetHarness}`
    : checkpoint.agentHarness;
  const header = `[Konomis] Resumed ${checkpoint.shortId} (${route}) · branch: ${checkpoint.branch} · ~${tokens} tok · ${formatDriftTag(drift)}`;
  return `${header}\n\n${body}`;
}

export function formatSaveConfirmation(
  checkpoint: CheckpointResponse,
  mirroredPath: string,
  syncedToServer: boolean,
): string {
  const syncStatus = syncedToServer
    ? "synced to server"
    : "OFFLINE (server unreachable — saved locally only)";
  return `[Konomis] Saved ${checkpoint.shortId} on ${checkpoint.branch} (${checkpoint.agentHarness}) · ${syncStatus} · mirror: ${mirroredPath}`;
}
