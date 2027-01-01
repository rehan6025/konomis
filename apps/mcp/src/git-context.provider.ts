import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const MAX_DIRTY_FILES = 20;
const MAX_DRIFT_FILES = 15;
const GIT_TIMEOUT_MS = 5000;

export interface GitDrift {
  status: "clean" | "drifted" | "unknown";
  commitsAhead: number;
  changedFiles: string[];
  warning?: string;
}

export interface IGitContextProvider {
  getRepoUrl(): Promise<string>;
  getBranch(): Promise<string>;
  getWorktreeKey(): Promise<string>;
  getCommitSha(): Promise<string | undefined>;
  getDirtyFiles(): Promise<string[]>;
  getDriftSince(savedSha: string | undefined): Promise<GitDrift>;
  getDeviceName(): string;
}

export type GitRunner = (args: string[], cwd: string) => Promise<string>;

const defaultGitRunner: GitRunner = async (args, cwd) => {
  const { stdout } = await execFileAsync("git", args, {
    cwd,
    timeout: GIT_TIMEOUT_MS,
    windowsHide: true,
  });
  return stdout.trim();
};

export class LocalGitContextProvider implements IGitContextProvider {
  constructor(
    private readonly cwd: string = process.env.KONOMIS_REPO_PATH || process.cwd(),
    private readonly runGit: GitRunner = defaultGitRunner,
  ) {}

  async getRepoUrl(): Promise<string> {
    try {
      const remote = await this.runGit(["config", "--get", "remote.origin.url"], this.cwd);
      if (remote) return remote;
    } catch {
      // No origin remote or not a git repo — fall back to folder name
    }
    return `local:${path.basename(this.cwd)}`;
  }

  async getBranch(): Promise<string> {
    try {
      const branch = await this.runGit(["branch", "--show-current"], this.cwd);
      return branch || "HEAD";
    } catch {
      return "main";
    }
  }

  async getCommitSha(): Promise<string | undefined> {
    try {
      const sha = await this.runGit(["rev-parse", "HEAD"], this.cwd);
      return sha || undefined;
    } catch {
      return undefined;
    }
  }

  getDeviceName(): string {
    return os.hostname();
  }

  async getWorktreeKey(): Promise<string> {
    try {
      const gitDir = await this.runGit(["rev-parse", "--git-dir"], this.cwd);
      const gitCommonDir = await this.runGit(["rev-parse", "--git-common-dir"], this.cwd);

      const resolvedGitDir = path.resolve(this.cwd, gitDir).toLowerCase();
      const resolvedCommonDir = path.resolve(this.cwd, gitCommonDir).toLowerCase();
      if (resolvedGitDir === resolvedCommonDir) {
        return "main";
      }

      const topLevel = await this.runGit(["rev-parse", "--show-toplevel"], this.cwd);
      const normalized = path.resolve(topLevel).replaceAll("\\", "/").toLowerCase();
      const hash = createHash("sha256").update(normalized).digest("hex").slice(0, 8);
      return `wt-${hash}`;
    } catch {
      return "main";
    }
  }

  async getDirtyFiles(): Promise<string[]> {
    try {
      const raw = await this.runGit(["status", "--porcelain"], this.cwd);
      return parseDirtyFiles(raw);
    } catch {
      return [];
    }
  }

  async getDriftSince(savedSha: string | undefined): Promise<GitDrift> {
    if (!savedSha) {
      return {
        status: "unknown",
        commitsAhead: 0,
        changedFiles: [],
        warning: "Checkpoint has no commit SHA.",
      };
    }

    try {
      const countRaw = await this.runGit(["rev-list", "--count", `${savedSha}..HEAD`], this.cwd);
      const commitsAhead = Number.parseInt(countRaw, 10) || 0;

      const diffRaw = await this.runGit(["diff", "--name-only", `${savedSha}..HEAD`], this.cwd);
      const changedFiles = capLines(diffRaw, MAX_DRIFT_FILES);

      if (commitsAhead === 0 && changedFiles.length === 0) {
        return { status: "clean", commitsAhead: 0, changedFiles: [] };
      }

      return { status: "drifted", commitsAhead, changedFiles };
    } catch {
      return {
        status: "unknown",
        commitsAhead: 0,
        changedFiles: [],
        warning: `Saved commit ${savedSha.slice(0, 7)} not found locally (branch may have rebased).`,
      };
    }
  }
}

export function capLines(raw: string, max: number): string[] {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length <= max) return lines;
  return [...lines.slice(0, max), `... +${lines.length - max} more`];
}

export function parseDirtyFiles(rawPorcelain: string): string[] {
  return capLines(rawPorcelain, MAX_DIRTY_FILES);
}
