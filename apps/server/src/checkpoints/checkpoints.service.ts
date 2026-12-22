import type { CheckpointResponse } from "@konomis/shared";
import { Inject, Injectable, NotImplementedException } from "@nestjs/common";
import { and, desc, eq } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../db/db.module.js";
import { repositories, sessionCheckpoints } from "../db/schema.js";
import type { CreateCheckpointInput } from "./checkpoints.schema.js";

@Injectable()
export class CheckpointsService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  /**
   * Turns SSH ("git@github.com:user/repo.git") and HTTPS ("https://github.com/user/repo.git")
   * into the same canonical form ("github.com/user/repo").
   */
  normalizeRepoUrl(rawUrl: string): string {
    // TODO:
    // 1. Trim + lowercase
    // 2. Strip leading "https://", "http://", "ssh://", and "git@"
    // 3. Replace ":" (between host and owner) with "/"
    // 4. Strip trailing ".git" and "/"
    void rawUrl;
    throw new NotImplementedException("TODO: implement normalizeRepoUrl");
  }

  async create(input: CreateCheckpointInput): Promise<CheckpointResponse> {
    // TODO:
    // 1. Normalize `input.repoUrl` and derive repo `name` (last segment after "/")
    // 2. Upsert into `repositories` using `.onConflictDoUpdate({ target: repositories.remoteUrl, set: { name } }).returning()`
    // 3. Insert into `sessionCheckpoints` using `.returning()`
    // 4. Map DB row -> CheckpointResponse (convert `createdAt` Date -> ISO string, `summary ?? undefined`)
    void this.db;
    void repositories;
    void sessionCheckpoints;
    void input;
    throw new NotImplementedException("TODO: implement create checkpoint");
  }

  async getLatest(repoUrl: string, branch: string): Promise<CheckpointResponse> {
    // TODO:
    // 1. Normalize `repoUrl`
    // 2. Find matching repo in `repositories` (`eq(repositories.remoteUrl, normalizedUrl)`)
    //    -> if missing, throw new NotFoundException(...)
    // 3. Query newest checkpoint in `sessionCheckpoints`:
    //    .where(and(eq(sessionCheckpoints.repositoryId, repo.id), eq(sessionCheckpoints.branch, branch)))
    //    .orderBy(desc(sessionCheckpoints.createdAt))
    //    .limit(1)
    //    -> if missing, throw new NotFoundException(...)
    // 4. Return mapped CheckpointResponse
    void and;
    void desc;
    void eq;
    void repoUrl;
    void branch;
    throw new NotImplementedException("TODO: implement getLatest checkpoint");
  }
}
