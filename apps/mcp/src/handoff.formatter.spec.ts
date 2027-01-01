import type { CheckpointResponse } from "@konomis/shared";
import { describe, expect, it } from "vitest";
import {
  estimateTokens,
  formatHandoffMarkdown,
  formatSaveConfirmation,
} from "./handoff.formatter.js";

const baseCheckpoint: CheckpointResponse = {
  id: 1,
  shortId: "kn-4f2a",
  repoUrl: "github.com/rehan/sellvia",
  branch: "feat/flash-sale",
  worktreeKey: "main",
  commitSha: "abcdef1234567",
  dirtyFiles: ["M src/checkout.ts"],
  deviceName: "laptop",
  agentHarness: "antigravity",
  workingGoal: "Fix checkout race condition",
  failedAttempts: ["Redis Redlock too slow"],
  nextSteps: ["Use Postgres SELECT FOR UPDATE"],
  touchedSymbols: ["InventoryService.reserveStock"],
  summary: "Switching to row-level lock.",
  createdAt: "2027-01-02T00:00:00.000Z",
};

describe("handoff.formatter", () => {
  it("estimates tokens conservatively at ~4 chars per token", () => {
    expect(estimateTokens("abcd")).toBe(1);
    expect(estimateTokens("a".repeat(41))).toBe(11);
  });

  it("formats compact Markdown with status header and drift warning", () => {
    const out = formatHandoffMarkdown(
      baseCheckpoint,
      {
        status: "drifted",
        commitsAhead: 2,
        changedFiles: ["src/checkout.ts", "src/inventory.ts"],
      },
      "codex",
    );

    expect(out).toContain(
      "[Konomis] Resumed kn-4f2a (antigravity -> codex) · branch: feat/flash-sale · ~",
    );
    expect(out).toContain("2 commits drift");
    expect(out).toContain("Drift warning:");
    expect(out).toContain("src/checkout.ts, src/inventory.ts");
    expect(out).toContain("Redis Redlock too slow");
    expect(out).toContain("InventoryService.reserveStock");
    expect(out).toContain("M src/checkout.ts");
  });

  it("omits empty optional sections to save tokens", () => {
    const minimal: CheckpointResponse = {
      ...baseCheckpoint,
      failedAttempts: [],
      nextSteps: [],
      touchedSymbols: [],
      dirtyFiles: [],
      summary: undefined,
    };

    const out = formatHandoffMarkdown(minimal, {
      status: "clean",
      commitsAhead: 0,
      changedFiles: [],
    });

    expect(out).toContain("· clean");
    expect(out).not.toContain("Failed Attempts");
    expect(out).not.toContain("Next Steps");
    expect(out).not.toContain("Touched Symbols");
    expect(out).not.toContain("Uncommitted Files");
  });

  it("renders synced and offline save confirmations clearly", () => {
    expect(formatSaveConfirmation(baseCheckpoint, ".konomis/HANDOFF.md", true)).toContain(
      "synced to server",
    );
    expect(formatSaveConfirmation(baseCheckpoint, ".konomis/HANDOFF.md", false)).toContain(
      "OFFLINE",
    );
  });
});
