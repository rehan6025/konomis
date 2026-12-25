import { Inject, Injectable } from "@nestjs/common";
import { and, eq } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../db/db.module.js";
import { repositories, type Repository } from "../db/schema.js";
import type { IRepoStore } from "./checkpoints.ports.js";

@Injectable()
export class DrizzleRepoStore implements IRepoStore {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async upsert(
    ownerId: string,
    name: string,
    canonicalUrl: string,
  ): Promise<Repository> {
    const [repo] = await this.db
      .insert(repositories)
      .values({ ownerId, name, remoteUrl: canonicalUrl })
      .onConflictDoUpdate({
        target: [repositories.ownerId, repositories.remoteUrl],
        set: { name },
      })
      .returning();

    if (!repo) {
      throw new Error("Failed to upsert repository");
    }
    return repo;
  }

  async findByUrl(ownerId: string, canonicalUrl: string): Promise<Repository | null> {
    const [repo] = await this.db
      .select()
      .from(repositories)
      .where(
        and(
          eq(repositories.ownerId, ownerId),
          eq(repositories.remoteUrl, canonicalUrl),
        ),
      )
      .limit(1);

    return repo ?? null;
  }
}
