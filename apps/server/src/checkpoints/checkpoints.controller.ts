import { Body, Controller, Get, Post, Query } from "@nestjs/common";
import { ZodValidationPipe } from "../common/pipes/zod-validation.pipe.js";
import {
  createCheckpointSchema,
  latestCheckpointQuerySchema,
  type CreateCheckpointInput,
  type LatestCheckpointQuery,
} from "./checkpoints.schema.js";
import { CheckpointsService } from "./checkpoints.service.js";

@Controller("checkpoints")
export class CheckpointsController {
  constructor(private readonly checkpointsService: CheckpointsService) {}

  @Post()
  create(
    @Body(new ZodValidationPipe(createCheckpointSchema))
    body: CreateCheckpointInput,
  ) {
    return this.checkpointsService.create(body);
  }

  @Get("latest")
  getLatest(
    @Query(new ZodValidationPipe(latestCheckpointQuerySchema))
    query: LatestCheckpointQuery,
  ) {
    return this.checkpointsService.getLatest(query.repoUrl, query.branch);
  }
}
