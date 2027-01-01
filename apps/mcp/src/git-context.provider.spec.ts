import { describe, expect, it } from "vitest";
import {
  LocalGitContextProvider,
  capLines,
  parseDirtyFiles,
  type GitRunner,
} from "./git-context.provider.js";

function makeFakeGit(handlers: Record<string, string | Error>): GitRunner {
  return async (args) => {
    const key = args.join(" ");
    const value = handlers[key];
    if (value instanceof Error) throw value;
    if (value === undefined) {
      throw new Error(`Unexpected git command: ${key}`);
    }
    return value;
  };
}

describe("LocalGitContextProvider", () => {
  it("returns origin remote URL when configured and falls back to local:<folder>", async () => {
    const withRemote = new LocalGitContextProvider(
      "D:\\projects\\konomis",
      makeFakeGit({
        "config --get remote.origin.url": "git@github.com:rehan/konomis.git",
      }),
    );
    expect(await withRemote.getRepoUrl()).toBe("git@github.com:rehan/konomis.git");

    const noRemote = new LocalGitContextProvider(
      "D:\\projects\\my-app",
      makeFakeGit({
        "config --get remote.origin.url": new Error("no remote"),
      }),
    );
    expect(await noRemote.getRepoUrl()).toBe("local:my-app");
  });

  it("handles branch, detached HEAD, and missing commit SHA", async () => {
    const provider = new LocalGitContextProvider(
      "D:\\projects\\konomis",
      makeFakeGit({
        "branch --show-current": "",
        "rev-parse HEAD": new Error("no commits yet"),
      }),
    );

    expect(await provider.getBranch()).toBe("HEAD");
    expect(await provider.getCommitSha()).toBeUndefined();
  });

  it("returns 'main' for primary worktree even with mixed Windows drive casing", async () => {
    const provider = new LocalGitContextProvider(
      "D:\\projects\\konomis",
      makeFakeGit({
        "rev-parse --git-dir": ".git",
        "rev-parse --git-common-dir": "d:\\projects\\konomis\\.git",
      }),
    );

    expect(await provider.getWorktreeKey()).toBe("main");
  });

  it("returns a stable wt-<8-hex> key for secondary git worktrees", async () => {
    const wt = new LocalGitContextProvider(
      "D:\\projects\\konomis-auth",
      makeFakeGit({
        "rev-parse --git-dir": "D:\\projects\\konomis\\.git\\worktrees\\auth",
        "rev-parse --git-common-dir": "D:\\projects\\konomis\\.git",
        "rev-parse --show-toplevel": "D:\\projects\\konomis-auth",
      }),
    );

    const key1 = await wt.getWorktreeKey();
    const key2 = await wt.getWorktreeKey();
    expect(key1).toMatch(/^wt-[0-9a-f]{8}$/);
    expect(key1).toBe(key2);
  });

  it("reports clean, drifted, missing-SHA, and rebased drift states", async () => {
    const missingSha = new LocalGitContextProvider("D:\\repo", makeFakeGit({}));
    expect(await missingSha.getDriftSince(undefined)).toEqual({
      status: "unknown",
      commitsAhead: 0,
      changedFiles: [],
      warning: "Checkpoint has no commit SHA.",
    });

    const clean = new LocalGitContextProvider(
      "D:\\repo",
      makeFakeGit({
        "rev-list --count abc1234..HEAD": "0",
        "diff --name-only abc1234..HEAD": "",
      }),
    );
    expect(await clean.getDriftSince("abc1234")).toEqual({
      status: "clean",
      commitsAhead: 0,
      changedFiles: [],
    });

    const drifted = new LocalGitContextProvider(
      "D:\\repo",
      makeFakeGit({
        "rev-list --count abc1234..HEAD": "3",
        "diff --name-only abc1234..HEAD": "src/a.ts\nsrc/b.ts",
      }),
    );
    expect(await drifted.getDriftSince("abc1234")).toEqual({
      status: "drifted",
      commitsAhead: 3,
      changedFiles: ["src/a.ts", "src/b.ts"],
    });

    const rebased = new LocalGitContextProvider(
      "D:\\repo",
      makeFakeGit({
        "rev-list --count deadbeef..HEAD": new Error("unknown revision"),
      }),
    );
    const rebasedResult = await rebased.getDriftSince("deadbeef");
    expect(rebasedResult.status).toBe("unknown");
    expect(rebasedResult.warning).toContain("deadbee");
  });

  it("caps dirty files at 20 and trims porcelain whitespace", () => {
    const lines = Array.from({ length: 23 }, (_, i) => ` M src/file-${i}.ts`).join("\r\n");
    const parsed = parseDirtyFiles(lines);
    expect(parsed).toHaveLength(21);
    expect(parsed[0]).toBe("M src/file-0.ts");
    expect(parsed[20]).toBe("... +3 more");
  });

  it("caps lines cleanly without adding overflow when under max", () => {
    expect(capLines("a.ts\n\nb.ts\n", 15)).toEqual(["a.ts", "b.ts"]);
  });
});
