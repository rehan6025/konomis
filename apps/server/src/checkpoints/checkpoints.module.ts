import { Module } from "@nestjs/common";
import { ApiKeyGuard } from "../common/guards/api-key.guard.js";
import { CheckpointsController } from "./checkpoints.controller.js";
import { CHECKPOINT_STORE, REPO_STORE } from "./checkpoints.ports.js";
import { CheckpointsService } from "./checkpoints.service.js";
import { DrizzleCheckpointStore } from "./drizzle-checkpoint.store.js";
import { DrizzleRepoStore } from "./drizzle-repo.store.js";
import { RepoUrlNormalizer } from "./repo-url.normalizer.js";

@Module({
  controllers: [CheckpointsController],
  providers: [
    ApiKeyGuard,
    RepoUrlNormalizer,
    { provide: REPO_STORE, useClass: DrizzleRepoStore },
    { provide: CHECKPOINT_STORE, useClass: DrizzleCheckpointStore },
    CheckpointsService,
  ],
})
export class CheckpointsModule {}
