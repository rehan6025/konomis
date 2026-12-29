import { Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, isNull } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../db/db.module.js";
import {
  sessionCheckpoints,
  type NewSessionCheckpoint,
  type SessionCheckpoint,
} from "../db/schema.js";
import type { ICheckpointStore } from "./checkpoints.ports.js";

@Injectable()
export class DrizzleCheckpointStore implements ICheckpointStore {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async insert(data: NewSessionCheckpoint): Promise<SessionCheckpoint> {
    const [created] = await this.db
      .insert(sessionCheckpoints)
      .values(data)
      .returning();

    if (!created) {
      throw new Error("Failed to insert session checkpoint");
    }
    return created;
  }

  async findLatest(
    repositoryId: number,
    branch: string,
    worktreeKey = "main",
  ): Promise<SessionCheckpoint | null> {
    const [latest] = await this.db
      .select()
      .from(sessionCheckpoints)
      .where(
        and(
          eq(sessionCheckpoints.repositoryId, repositoryId),
          eq(sessionCheckpoints.branch, branch),
          eq(sessionCheckpoints.worktreeKey, worktreeKey),
          isNull(sessionCheckpoints.supersededBy),
        ),
      )
      .orderBy(desc(sessionCheckpoints.createdAt), desc(sessionCheckpoints.id))
      .limit(1);

    return latest ?? null;
  }
}
