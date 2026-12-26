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
  ) { }

  async create(
    input: CreateCheckpointInput,
    ownerId: string,
  ): Promise<CheckpointResponse> {
    const { canonicalUrl, repoName } = this.normalizer.normalize(input.repoUrl);
    const repo = await this.repoStore.upsert(ownerId, repoName, canonicalUrl);

    const saved = await this.checkpointStore.insert({
      repositoryId: repo.id,
      branch: input.branch,
      commitSha: input.commitSha ?? null,
      deviceName: input.deviceName,
      agentHarness: input.agentHarness,
      workingGoal: input.workingGoal,
      failedAttempts: input.failedAttempts,
      nextSteps: input.nextSteps,
      touchedSymbols: input.touchedSymbols,
      summary: input.summary ?? null,
    });

    return this.toResponse(saved, repo.remoteUrl);
  }

  async getLatest(
    repoUrl: string,
    branch: string,
    ownerId: string,
  ): Promise<CheckpointResponse> {
    const { canonicalUrl } = this.normalizer.normalize(repoUrl);
    const repo = await this.repoStore.findByUrl(ownerId, canonicalUrl);

    if (!repo) {
      throw new NotFoundException(`Repository not found for ${canonicalUrl}`);
    }

    const latest = await this.checkpointStore.findLatest(repo.id, branch);
    if (!latest) {
      throw new NotFoundException(
        `No checkpoint found for ${canonicalUrl} on branch "${branch}"`,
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
      repoUrl,
      branch: row.branch,
      commitSha: row.commitSha ?? undefined,
      deviceName: row.deviceName,
      agentHarness: row.agentHarness,
      workingGoal: row.workingGoal,
      failedAttempts: row.failedAttempts,
      nextSteps: row.nextSteps,
      touchedSymbols: row.touchedSymbols,
      summary: row.summary ?? undefined,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
