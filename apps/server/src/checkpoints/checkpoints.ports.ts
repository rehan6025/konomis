import type {
  NewSessionCheckpoint,
  Repository,
  SessionCheckpoint,
} from "../db/schema.js";

export const REPO_STORE = Symbol("REPO_STORE");
export const CHECKPOINT_STORE = Symbol("CHECKPOINT_STORE");

export interface IRepoStore {
  upsert(ownerId: string, name: string, canonicalUrl: string): Promise<Repository>;
  findByUrl(ownerId: string, canonicalUrl: string): Promise<Repository | null>;
}

export interface ICheckpointStore {
  insert(data: NewSessionCheckpoint): Promise<SessionCheckpoint>;
  findLatest(
    repositoryId: number,
    branch: string,
    worktreeKey?: string,
  ): Promise<SessionCheckpoint | null>;
}
