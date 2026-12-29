import { Body, Controller, Get, Post, Query, UseGuards } from "@nestjs/common";
import { OwnerId } from "../common/decorators/owner-id.decorator.js";
import { ApiKeyGuard } from "../common/guards/api-key.guard.js";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe.js";
import {
  createCheckpointSchema,
  latestCheckpointQuerySchema,
  type CreateCheckpointInput,
  type LatestCheckpointQuery,
} from "./checkpoints.schema.js";
import { CheckpointsService } from "./checkpoints.service.js";

@UseGuards(ApiKeyGuard)
@Controller("checkpoints")
export class CheckpointsController {
  constructor(private readonly checkpointsService: CheckpointsService) {}

  @Post()
  create(
    @Body(new ZodValidationPipe(createCheckpointSchema))
    body: CreateCheckpointInput,
    @OwnerId() ownerId: string,
  ) {
    return this.checkpointsService.create(body, ownerId);
  }

  @Get("latest")
  getLatest(
    @Query(new ZodValidationPipe(latestCheckpointQuerySchema))
    query: LatestCheckpointQuery,
    @OwnerId() ownerId: string,
  ) {
    return this.checkpointsService.getLatest(
      query.repoUrl,
      query.branch,
      ownerId,
      query.worktreeKey,
    );
  }
}
