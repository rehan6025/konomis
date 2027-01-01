import type { CheckpointResponse, CreateCheckpointDto } from "@konomis/shared";

const DEFAULT_API_URL = "http://localhost:3000";
const DEFAULT_TIMEOUT_MS = 5000;

export interface IKonomisApiClient {
  saveCheckpoint(dto: CreateCheckpointDto): Promise<CheckpointResponse>;
  getLatestHandoff(
    repoUrl: string,
    branch: string,
    worktreeKey?: string,
  ): Promise<CheckpointResponse | null>;
}

export type FetchLike = typeof fetch;

export class HttpKonomisClient implements IKonomisApiClient {
  private readonly baseUrl: string;

  constructor(
    baseUrl: string = process.env.KONOMIS_API_URL || DEFAULT_API_URL,
    private readonly apiKey: string | undefined = process.env.KONOMIS_API_KEY,
    private readonly timeoutMs: number = DEFAULT_TIMEOUT_MS,
    private readonly fetchFn: FetchLike = globalThis.fetch,
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  async saveCheckpoint(dto: CreateCheckpointDto): Promise<CheckpointResponse> {
    const res = await this.request(`${this.baseUrl}/checkpoints`, {
      method: "POST",
      headers: this.buildHeaders(true),
      body: JSON.stringify(dto),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`POST /checkpoints failed (${res.status}): ${text || res.statusText}`);
    }

    return (await res.json()) as CheckpointResponse;
  }

  async getLatestHandoff(
    repoUrl: string,
    branch: string,
    worktreeKey = "main",
  ): Promise<CheckpointResponse | null> {
    const params = new URLSearchParams({ repoUrl, branch, worktreeKey });
    const res = await this.request(`${this.baseUrl}/checkpoints/latest?${params.toString()}`, {
      method: "GET",
      headers: this.buildHeaders(false),
    });

    if (res.status === 404) {
      return null;
    }

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`GET /checkpoints/latest failed (${res.status}): ${text || res.statusText}`);
    }

    return (await res.json()) as CheckpointResponse;
  }

  private buildHeaders(hasJsonBody: boolean): Record<string, string> {
    const headers: Record<string, string> = {};
    if (hasJsonBody) headers["content-type"] = "application/json";
    if (this.apiKey?.trim()) headers["x-api-key"] = this.apiKey.trim();
    return headers;
  }

  private async request(url: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      return await this.fetchFn(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }
}
