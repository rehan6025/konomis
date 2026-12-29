import { NotFoundException } from "@nestjs/common";
import { beforeEach, describe, expect, it } from "vitest";
import type {
  NewSessionCheckpoint,
  Repository,
  SessionCheckpoint,
} from "../db/schema.js";
import type { ICheckpointStore, IRepoStore } from "./checkpoints.ports.js";
import { CheckpointsService } from "./checkpoints.service.js";
import { RepoUrlNormalizer } from "./repo-url.normalizer.js";

class FakeRepoStore implements IRepoStore {
  private rows: Repository[] = [];
  private nextId = 1;

  async upsert(
    ownerId: string,
    name: string,
    canonicalUrl: string,
  ): Promise<Repository> {
    const existing = this.rows.find(
      (r) => r.ownerId === ownerId && r.remoteUrl === canonicalUrl,
    );
    if (existing) {
      existing.name = name;
      return existing;
    }

    const created: Repository = {
      id: this.nextId++,
      ownerId,
      name,
      remoteUrl: canonicalUrl,
      defaultBranch: "main",
      createdAt: new Date(),
    };
    this.rows.push(created);
    return created;
  }

  async findByUrl(ownerId: string, canonicalUrl: string): Promise<Repository | null> {
    return (
      this.rows.find(
        (r) => r.ownerId === ownerId && r.remoteUrl === canonicalUrl,
      ) ?? null
    );
  }
}

class FakeCheckpointStore implements ICheckpointStore {
  private rows: SessionCheckpoint[] = [];
  private nextId = 1;

  async insert(data: NewSessionCheckpoint): Promise<SessionCheckpoint> {
    const created: SessionCheckpoint = {
      id: this.nextId++,
      shortId: data.shortId,
      repositoryId: data.repositoryId,
      branch: data.branch,
      worktreeKey: data.worktreeKey ?? "main",
      commitSha: data.commitSha ?? null,
      dirtyFiles: data.dirtyFiles ?? [],
      deviceName: data.deviceName,
      agentHarness: data.agentHarness,
      workingGoal: data.workingGoal,
      failedAttempts: data.failedAttempts ?? [],
      nextSteps: data.nextSteps ?? [],
      touchedSymbols: data.touchedSymbols ?? [],
      summary: data.summary ?? null,
      supersededBy: data.supersededBy ?? null,
      createdAt: new Date(Date.now() + this.nextId * 1000),
    };
    this.rows.push(created);
    return created;
  }

  async findLatest(
    repositoryId: number,
    branch: string,
    worktreeKey = "main",
  ): Promise<SessionCheckpoint | null> {
    const matching = this.rows
      .filter(
        (r) =>
          r.repositoryId === repositoryId &&
          r.branch === branch &&
          r.worktreeKey === worktreeKey &&
          r.supersededBy === null,
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id);

    return matching[0] ?? null;
  }
}

describe("CheckpointsService", () => {
  let service: CheckpointsService;

  beforeEach(() => {
    service = new CheckpointsService(
      new RepoUrlNormalizer(),
      new FakeRepoStore(),
      new FakeCheckpointStore(),
    );
  });

  it("saves via SSH URL and resumes via HTTPS URL for the same owner", async () => {
    await service.create(
      {
        repoUrl: "git@github.com:rehan/sellvia.git",
        branch: "feat/flash-sale",
        worktreeKey: "main",
        commitSha: "abc1234",
        dirtyFiles: ["M src/checkout.service.ts"],
        deviceName: "laptop",
        agentHarness: "antigravity",
        workingGoal: "Fix checkout race condition",
        failedAttempts: ["Redis Redlock too slow"],
        nextSteps: ["Use Postgres SELECT FOR UPDATE"],
        touchedSymbols: ["InventoryService.reserveStock"],
      },
      "user-1",
    );

    const resumed = await service.getLatest(
      "https://github.com/rehan/sellvia",
      "feat/flash-sale",
      "user-1",
    );

    expect(resumed.shortId).toMatch(/^kn-[0-9a-f]{4}$/);
    expect(resumed.repoUrl).toBe("github.com/rehan/sellvia");
    expect(resumed.commitSha).toBe("abc1234");
    expect(resumed.dirtyFiles).toEqual(["M src/checkout.service.ts"]);
    expect(resumed.workingGoal).toBe("Fix checkout race condition");
    expect(resumed.failedAttempts).toEqual(["Redis Redlock too slow"]);
    expect(resumed.agentHarness).toBe("antigravity");
  });

  it("returns the newest checkpoint when multiple checkpoints exist on a branch", async () => {
    await service.create(
      {
        repoUrl: "https://github.com/rehan/konomis",
        branch: "main",
        worktreeKey: "main",
        dirtyFiles: [],
        deviceName: "laptop",
        agentHarness: "codex",
        workingGoal: "First goal",
        failedAttempts: [],
        nextSteps: [],
        touchedSymbols: [],
      },
      "local",
    );

    await service.create(
      {
        repoUrl: "https://github.com/rehan/konomis",
        branch: "main",
        worktreeKey: "main",
        dirtyFiles: [],
        deviceName: "pc",
        agentHarness: "antigravity",
        workingGoal: "Updated goal",
        failedAttempts: [],
        nextSteps: ["Build MCP"],
        touchedSymbols: [],
      },
      "local",
    );

    const latest = await service.getLatest(
      "https://github.com/rehan/konomis",
      "main",
      "local",
    );
    expect(latest.workingGoal).toBe("Updated goal");
    expect(latest.deviceName).toBe("pc");
  });

  it("isolates parallel git worktrees on the same repo and branch", async () => {
    await service.create(
      {
        repoUrl: "https://github.com/rehan/konomis",
        branch: "main",
        worktreeKey: "wt-auth",
        dirtyFiles: ["M src/auth.ts"],
        deviceName: "pc",
        agentHarness: "claude",
        workingGoal: "Auth worktree",
        failedAttempts: [],
        nextSteps: [],
        touchedSymbols: [],
      },
      "local",
    );

    await service.create(
      {
        repoUrl: "https://github.com/rehan/konomis",
        branch: "main",
        worktreeKey: "wt-mcp",
        dirtyFiles: ["M apps/mcp/src/index.ts"],
        deviceName: "pc",
        agentHarness: "codex",
        workingGoal: "MCP worktree",
        failedAttempts: [],
        nextSteps: [],
        touchedSymbols: [],
      },
      "local",
    );

    const authLatest = await service.getLatest(
      "https://github.com/rehan/konomis",
      "main",
      "local",
      "wt-auth",
    );
    const mcpLatest = await service.getLatest(
      "https://github.com/rehan/konomis",
      "main",
      "local",
      "wt-mcp",
    );

    expect(authLatest.workingGoal).toBe("Auth worktree");
    expect(mcpLatest.workingGoal).toBe("MCP worktree");
  });

  it("isolates repositories between different owners", async () => {
    await service.create(
      {
        repoUrl: "https://github.com/rehan/konomis",
        branch: "main",
        worktreeKey: "main",
        dirtyFiles: [],
        deviceName: "laptop",
        agentHarness: "cursor",
        workingGoal: "User A secret work",
        failedAttempts: [],
        nextSteps: [],
        touchedSymbols: [],
      },
      "user-a",
    );

    await expect(
      service.getLatest("https://github.com/rehan/konomis", "main", "user-b"),
    ).rejects.toThrow(NotFoundException);
  });

  it("throws NotFoundException when branch has no checkpoints", async () => {
    await service.create(
      {
        repoUrl: "https://github.com/rehan/konomis",
        branch: "main",
        worktreeKey: "main",
        dirtyFiles: [],
        deviceName: "laptop",
        agentHarness: "claude",
        workingGoal: "Main branch task",
        failedAttempts: [],
        nextSteps: [],
        touchedSymbols: [],
      },
      "local",
    );

    await expect(
      service.getLatest("https://github.com/rehan/konomis", "feat/other", "local"),
    ).rejects.toThrow(NotFoundException);
  });
});
