import { Injectable } from "@nestjs/common";

export interface NormalizedRepo {
  canonicalUrl: string;
  repoName: string;
}

@Injectable()
export class RepoUrlNormalizer {
  /**
   * Canonicalizes SSH, HTTPS, and local git remote identifiers so multiple
   * machines pointing at the same repository resolve to one shared key.
   */
  normalize(rawUrl: string): NormalizedRepo {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      throw new Error("Repository URL cannot be empty");
    }

    if (trimmed.toLowerCase().startsWith("local:")) {
      const repoName = trimmed.slice("local:".length).trim().toLowerCase();
      if (!repoName) {
        throw new Error("Invalid local repository identifier");
      }
      return { canonicalUrl: `local:${repoName}`, repoName };
    }

    const canonicalUrl = trimmed
      .replace(/^[a-z]+:\/\//i, "")
      .replace(/^[^/]+@/, "")
      .replace(/^([^/:]+):([^0-9/])/, "$1/$2")
      .replace(/\/+$/, "")
      .replace(/\.git$/i, "")
      .replace(/\/+$/, "")
      .toLowerCase();

    const parts = canonicalUrl.split("/").filter(Boolean);
    if (parts.length < 2) {
      throw new Error(`Invalid repository URL: ${rawUrl}`);
    }

    const repoName = parts[parts.length - 1]!;
    return { canonicalUrl, repoName };
  }
}
