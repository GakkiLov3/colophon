import { describe, expect, it } from "vitest";
import { fromBase64 } from "../src/github";
import { getRunForCommit } from "../src/runs";
import { commitChanges } from "../src/publish";
import { updateOptions } from "../src/site";
import { parsePostFile, groupPostEntries, postChanges, serializePostTranslation } from "../src/content";
import { validateManifest } from "../src/validate";
import { manifest, site, makeGitHub } from "./helpers";
import type { Post } from "../src/types";

describe("0.5.8 red-team regressions", () => {
  it("refuses to overwrite malformed site.json instead of resetting it to {}", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path.includes("/contents/src/data/site.json")) {
        return { body: { type: "file", content: btoa("{ broken json") } };
      }
      return { body: {} };
    });
    await expect(updateOptions(gh, site, { lang: "en" })).rejects.toMatchObject({ code: "invalid_input" });
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);
  });

  it("keeps translation-specific extras and never copies primary extras into translations", () => {
    const post: Post = {
      slug: "half-full",
      title: "半满",
      published: "2026-12-01",
      description: "摘要",
      tags: ["随笔"],
      cover: "",
      body: "主语言正文",
      extra: { primaryOnly: "keep" },
      translations: {
        en: {
          title: "Half Full",
          description: "Summary",
          body: "English body",
          extra: { translationOnly: "keep-en" },
        },
      },
    };
    const text = serializePostTranslation(post, "en", post.translations!.en!);
    expect(text).toContain("translationOnly");
    expect(text).not.toContain("primaryOnly");
    const parsed = parsePostFile("half-full.en.md", text);
    const primaryPost: Post = { ...post };
    delete primaryPost.translations;
    const grouped = groupPostEntries([primaryPost, parsed]);
    expect(grouped.broken).toEqual([]);
    expect(grouped.posts[0]?.translations?.en?.extra).toEqual({ translationOnly: "keep-en" });
    const changes = postChanges(site.manifest, grouped.posts[0]!);
    const translationFile = changes.find((c) => c.path.endsWith(".en.md"));
    expect(translationFile?.content).toContain("translationOnly");
    expect(translationFile?.content).not.toContain("primaryOnly");
  });

  it("does not misreport a blob/tree failure as a commit conflict", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === "/repos/student/student.github.io" && call.method === "GET") {
        return { body: { archived: false } };
      }
      if (call.path.endsWith("/git/ref/heads/main")) return { body: { object: { sha: "head1" } } };
      if (call.path.endsWith("/git/commits/head1")) return { body: { tree: { sha: "tree0" } } };
      if (call.path.endsWith("/git/blobs")) return { body: { sha: "blob1" } };
      if (call.path.endsWith("/git/trees")) return { status: 422, body: { message: "invalid path" } };
      return { body: {} };
    });
    await expect(
      commitChanges(gh, { owner: "student", repo: "student.github.io", branch: "main" }, [
        { path: "src/content/posts/a.md", content: "hello" },
      ], "test", { expectedParentSha: "head1" }),
    ).rejects.not.toMatchObject({ code: "commit_conflict" });
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);
  });

  it("filters out non-deploy workflows when workflow discovery is unavailable", async () => {
    const runs = [
      { id: 91, status: "completed", conclusion: "failure", created_at: "x", updated_at: "x", html_url: "u", head_branch: "main", head_sha: "sha1", path: ".github/workflows/ci.yml", name: "CI" },
      { id: 92, status: "completed", conclusion: "success", created_at: "x", updated_at: "x", html_url: "u", head_branch: "main", head_sha: "sha1", path: ".github/workflows/deploy.yml", name: "Deploy to GitHub Pages" },
    ];
    const { gh } = makeGitHub((call) => {
      if (call.path.includes("/actions/workflows?")) return { status: 404, body: {} };
      if (call.path.includes("/actions/runs?")) return { body: { workflow_runs: runs } };
      return { status: 404, body: {} };
    });
    const matched = await getRunForCommit(gh, "o", "r", "sha1");
    expect(matched?.id).toBe(92);
  });

  it("rejects query, fragment and percent-encoded traversal in manifest paths", () => {
    for (const bad of ["src/content/posts?x=1", "src/content/posts#f", "src/content/%2e%2e/x"]) {
      const issues = validateManifest({ ...manifest, content: { ...manifest.content, posts: bad } });
      expect(issues.some((issue) => issue.path === ".site.json#content.posts" && issue.level === "error")).toBe(true);
    }
  });

  it("wraps invalid base64 in a controlled CoreError", () => {
    expect(() => fromBase64("@@@")).toThrowError(/无法解码/);
  });
});
