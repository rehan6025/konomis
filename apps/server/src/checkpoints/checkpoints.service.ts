import { randomBytes } from "node:crypto";
import type { CheckpointResponse } from "@konomis/shared";
import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { SessionCheckpoint } from "../db/schema.js";
import {
  CHECKPOINT_STORE,
  REPO_STORE,
  type ICheckpointStore,
  type IRepoStore,
} from "./checkpoints.ports.js";
import type { CreateCheckpointInput } from "./checkpoints.schema.js";
import { RepoUrlNormalizer } from "./repo-url.normalizer.js";

@Injectable()
export class CheckpointsService {
  constructor(
    private readonly normalizer: RepoUrlNormalizer,
    @Inject(REPO_STORE) private readonly repoStore: IRepoStore,
    @Inject(CHECKPOINT_STORE) private readonly checkpointStore: ICheckpointStore,
  ) {}

  async create(
    input: CreateCheckpointInput,
    ownerId: string,
  ): Promise<CheckpointResponse> {
    const { canonicalUrl, repoName } = this.normalizer.normalize(input.repoUrl);
    const repo = await this.repoStore.upsert(ownerId, repoName, canonicalUrl);
    const shortId = `kn-${randomBytes(2).toString("hex")}`;

    const saved = await this.checkpointStore.insert({
      shortId,
      repositoryId: repo.id,
      branch: input.branch,
      worktreeKey: input.worktreeKey ?? "main",
      commitSha: input.commitSha ?? null,
      dirtyFiles: input.dirtyFiles ?? [],
      deviceName: input.deviceName,
      agentHarness: input.agentHarness,
      workingGoal: input.workingGoal,
      failedAttempts: input.failedAttempts,
      nextSteps: input.nextSteps,
      touchedSymbols: input.touchedSymbols,
      summary: input.summary ?? null,
      supersededBy: null,
    });

    return this.toResponse(saved, repo.remoteUrl);
  }

  async getLatest(
    repoUrl: string,
    branch: string,
    ownerId: string,
    worktreeKey = "main",
  ): Promise<CheckpointResponse> {
    const { canonicalUrl } = this.normalizer.normalize(repoUrl);
    const repo = await this.repoStore.findByUrl(ownerId, canonicalUrl);

    if (!repo) {
      throw new NotFoundException(`Repository not found for ${canonicalUrl}`);
    }

    const latest = await this.checkpointStore.findLatest(
      repo.id,
      branch,
      worktreeKey,
    );
    if (!latest) {
      throw new NotFoundException(
        `No checkpoint found for ${canonicalUrl} on branch "${branch}" (worktree "${worktreeKey}")`,
      );
    }

    return this.toResponse(latest, repo.remoteUrl);
  }

  private toResponse(
    row: SessionCheckpoint,
    repoUrl: string,
  ): CheckpointResponse {
    return {
      id: row.id,
      shortId: row.shortId,
      repoUrl,
      branch: row.branch,
      worktreeKey: row.worktreeKey,
      commitSha: row.commitSha ?? undefined,
      dirtyFiles: row.dirtyFiles,
      deviceName: row.deviceName,
      agentHarness: row.agentHarness,
      workingGoal: row.workingGoal,
      failedAttempts: row.failedAttempts,
      nextSteps: row.nextSteps,
      touchedSymbols: row.touchedSymbols,
      summary: row.summary ?? undefined,
      supersededBy: row.supersededBy ?? undefined,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
