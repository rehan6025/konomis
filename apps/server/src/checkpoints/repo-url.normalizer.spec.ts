import { describe, expect, it } from "vitest";
import { RepoUrlNormalizer } from "./repo-url.normalizer.js";

describe("RepoUrlNormalizer", () => {
  const normalizer = new RepoUrlNormalizer();

  it("normalizes HTTPS URLs with uppercase, .git, and trailing slashes", () => {
    expect(normalizer.normalize("https://github.com/Rehan/Konomis.git/")).toEqual({
      canonicalUrl: "github.com/rehan/konomis",
      repoName: "konomis",
    });
  });

  it("normalizes SCP-style SSH URLs to match HTTPS", () => {
    expect(normalizer.normalize("git@github.com:rehan/konomis.git")).toEqual({
      canonicalUrl: "github.com/rehan/konomis",
      repoName: "konomis",
    });
  });

  it("normalizes ssh:// URLs and strips embedded auth tokens", () => {
    expect(normalizer.normalize("ssh://git@github.com/rehan/konomis.git")).toEqual({
      canonicalUrl: "github.com/rehan/konomis",
      repoName: "konomis",
    });
    expect(
      normalizer.normalize("https://oauth2:ghp_secret@github.com/rehan/konomis.git"),
    ).toEqual({
      canonicalUrl: "github.com/rehan/konomis",
      repoName: "konomis",
    });
  });

  it("handles nested GitLab groups and preserves host ports", () => {
    expect(normalizer.normalize("https://gitlab.com/team/sub-group/api.git")).toEqual({
      canonicalUrl: "gitlab.com/team/sub-group/api",
      repoName: "api",
    });
    expect(normalizer.normalize("http://localhost:3000/rehan/app.git")).toEqual({
      canonicalUrl: "localhost:3000/rehan/app",
      repoName: "app",
    });
  });

  it("handles local:<name> fallback cleanly", () => {
    expect(normalizer.normalize("local:My-App")).toEqual({
      canonicalUrl: "local:my-app",
      repoName: "my-app",
    });
  });

  it("throws on empty or malformed inputs", () => {
    expect(() => normalizer.normalize("   ")).toThrow();
    expect(() => normalizer.normalize("local:   ")).toThrow();
    expect(() => normalizer.normalize("just-a-word")).toThrow();
  });
});
