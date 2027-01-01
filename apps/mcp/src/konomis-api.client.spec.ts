import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { CheckpointResponse } from "@konomis/shared";
import { describe, expect, it, vi } from "vitest";
import { HttpKonomisClient } from "./konomis-api.client.js";
import { FileLocalHandoffStore } from "./local-handoff.store.js";

const sampleResponse: CheckpointResponse = {
  id: 1,
  shortId: "kn-4f2a",
  repoUrl: "github.com/rehan/konomis",
  branch: "main",
  worktreeKey: "main",
  dirtyFiles: [],
  deviceName: "pc",
  agentHarness: "antigravity",
  workingGoal: "Ship MCP bridge",
  createdAt: "2027-01-02T00:00:00.000Z",
};

describe("HttpKonomisClient", () => {
  it("POSTs checkpoint with x-api-key header and trims trailing slash", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(sampleResponse), { status: 201 }),
    );
    const client = new HttpKonomisClient("http://localhost:3000/", "secret-key", 1000, fetchMock);

    const saved = await client.saveCheckpoint({
      repoUrl: "git@github.com:rehan/konomis.git",
      branch: "main",
      deviceName: "pc",
      agentHarness: "antigravity",
      workingGoal: "Ship MCP bridge",
    });

    expect(saved.shortId).toBe("kn-4f2a");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/checkpoints",
      expect.objectContaining({
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": "secret-key",
        },
      }),
    );
  });

  it("returns null on 404 from GET /checkpoints/latest", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("Not found", { status: 404 }),
    );
    const client = new HttpKonomisClient("http://localhost:3000", undefined, 1000, fetchMock);

    const result = await client.getLatestHandoff("github.com/rehan/konomis", "feat/x", "wt-12345678");
    expect(result).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/checkpoints/latest?repoUrl=github.com%2Frehan%2Fkonomis&branch=feat%2Fx&worktreeKey=wt-12345678",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("throws descriptive error on non-404 failure", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("db down", { status: 503, statusText: "Service Unavailable" }),
    );
    const client = new HttpKonomisClient("http://localhost:3000", undefined, 1000, fetchMock);

    await expect(client.getLatestHandoff("github.com/rehan/konomis", "main")).rejects.toThrow(
      "GET /checkpoints/latest failed (503): db down",
    );
  });
});

describe("FileLocalHandoffStore", () => {
  it("returns null when missing, then writes and reads .konomis/HANDOFF.md", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "konomis-handoff-"));
    try {
      const store = new FileLocalHandoffStore(tempDir);
      expect(await store.read()).toBeNull();

      await store.write("# Handoff\nTest card");
      expect(await store.read()).toBe("# Handoff\nTest card");
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
