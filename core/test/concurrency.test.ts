import { describe, expect, it } from "vitest";
import {
  getBranchHead,
  getSite,
  inspectCommitConflict,
  publish,
  updateOptions,
} from "../src/index";
import { makeGitHub, site } from "./helpers";

const API = "/repos/student/student.github.io";

describe("getBranchHead", () => {
  it("returns the branch head sha", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === `${API}/git/ref/heads/main`) return { body: { object: { sha: "head-1" } } };
      return { status: 404, body: {} };
    });
    expect(await getBranchHead(gh, site)).toBe("head-1");
    expect(calls[0]?.method).toBe("GET");
  });
});

describe("inspectCommitConflict", () => {
  const tree = (entries: Record<string, string>, truncated = false) => ({
    body: {
      truncated,
      tree: Object.entries(entries).map(([path, sha]) => ({ path, type: "blob", sha })),
    },
  });

  it("returns null when HEAD still matches the expected parent", async () => {
    let trees = 0;
    const { gh } = makeGitHub((call) => {
      if (call.path === `${API}/git/ref/heads/main`) return { body: { object: { sha: "base" } } };
      if (call.path.includes("/git/trees/")) {
        trees += 1;
        return tree({});
      }
      return { status: 404, body: {} };
    });
    expect(
      await inspectCommitConflict(gh, site, "base", ["src/content/posts/a.md"]),
    ).toBeNull();
    expect(trees).toBe(0);
  });

  it("splits local paths into conflicting and non-conflicting against remote changes", async () => {
    const { gh } = makeGitHub((call) => {
      if (call.path === `${API}/git/ref/heads/main`) return { body: { object: { sha: "head-2" } } };
      if (call.path === `${API}/git/trees/base?recursive=1`) {
        return tree({
          "src/content/posts/a.md": "a1",
          "src/content/posts/b.md": "b1",
          "src/content/posts/gone.md": "g1",
        });
      }
      if (call.path === `${API}/git/trees/head-2?recursive=1`) {
        return tree({
          "src/content/posts/a.md": "a2",
          "src/content/posts/b.md": "b1",
          "src/content/posts/remote.md": "r1",
        });
      }
      return { status: 404, body: {} };
    });

    const info = await inspectCommitConflict(gh, site, "base", [
      "src/content/posts/a.md",
      "src/content/posts/b.md",
      "src/content/posts/local.md",
      "src/content/posts/a.md",
    ]);

    expect(info).toMatchObject({
      expectedParentSha: "base",
      currentParentSha: "head-2",
      localPaths: ["src/content/posts/a.md", "src/content/posts/b.md", "src/content/posts/local.md"],
      remotePaths: ["src/content/posts/a.md", "src/content/posts/gone.md", "src/content/posts/remote.md"],
      conflictingPaths: ["src/content/posts/a.md"],
      nonConflictingPaths: ["src/content/posts/b.md", "src/content/posts/local.md"],
      remoteOnlyPaths: ["src/content/posts/gone.md", "src/content/posts/remote.md"],
    });
    expect(info?.conservative).toBeUndefined();
  });

  it("treats every local path as conflicting when a tree is truncated or unreadable", async () => {
    const { gh } = makeGitHub((call) => {
      if (call.path === `${API}/git/ref/heads/main`) return { body: { object: { sha: "head-2" } } };
      if (call.path === `${API}/git/trees/base?recursive=1`) return tree({ "a.md": "1" }, true);
      if (call.path === `${API}/git/trees/head-2?recursive=1`) return tree({ "a.md": "2", "b.md": "3" });
      return { status: 404, body: {} };
    });

    const info = await inspectCommitConflict(gh, site, "base", ["src/content/posts/a.md", "src/content/posts/b.md"]);
    expect(info).toMatchObject({
      currentParentSha: "head-2",
      conflictingPaths: ["src/content/posts/a.md", "src/content/posts/b.md"],
      nonConflictingPaths: [],
      remoteOnlyPaths: [],
      conservative: true,
    });
  });

  it("falls back conservatively when tree reads fail", async () => {
    const { gh } = makeGitHub((call) => {
      if (call.path === `${API}/git/ref/heads/main`) return { body: { object: { sha: "head-2" } } };
      return { status: 500, body: { message: "boom" } };
    });
    const info = await inspectCommitConflict(gh, site, "base", ["src/content/posts/a.md"]);
    expect(info).toMatchObject({
      conflictingPaths: ["src/content/posts/a.md"],
      conservative: true,
    });
  });
});

describe("publish with expectedParentSha", () => {
  it("rejects a stale parent without creating blobs, trees or commits", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === `${API}/git/ref/heads/main`) return { body: { object: { sha: "remote-new" } } };
      return { status: 404, body: {} };
    });

    await expect(
      publish(gh, site, [{ path: "src/content/posts/a.md", content: "local" }], {
        expectedParentSha: "local-base",
      }),
    ).rejects.toMatchObject({
      code: "commit_conflict",
      message: "仓库刚才有新提交，发布没有覆盖它。请先处理冲突。",
      details: { expectedParentSha: "local-base", parentSha: "remote-new", localPaths: ["src/content/posts/a.md"] },
    });
    expect(calls.filter((call) => call.method === "PATCH")).toHaveLength(0);
    expect(calls.filter((call) => call.path.includes("/git/blobs"))).toHaveLength(0);
  });

  it("commits on top of the expected parent and passes its sha as parent", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === `${API}/git/ref/heads/main`) return { body: { object: { sha: "head-2" } } };
      if (call.path === `${API}/git/commits/head-2`) return { body: { sha: "head-2", tree: { sha: "tree-2" } } };
      if (call.path === `${API}/git/blobs`) return { body: { sha: "blob" } };
      if (call.path === `${API}/git/trees`) return { body: { sha: "tree-3" } };
      if (call.path === `${API}/git/commits`) return { body: { sha: "commit-3" } };
      if (call.path === `${API}/git/refs/heads/main`) return { body: {} };
      return { status: 404, body: {} };
    });

    const result = await publish(gh, site, [{ path: "src/content/posts/a.md", content: "local" }], {
      expectedParentSha: "head-2",
    });
    expect(result).toEqual({ commitSha: "commit-3", files: 1 });
    const commit = calls.find((call) => call.method === "POST" && call.path === `${API}/git/commits`);
    expect((commit?.body as { parents: string[] }).parents).toEqual(["head-2"]);
  });
});

describe("updateOptions with expectedParentSha", () => {
  const base64 = (value: unknown) => btoa(JSON.stringify(value));

  it("rejects a stale parent before writing site.json", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path.startsWith(`${API}/contents/src/data/site.json`)) {
        return { body: { type: "file", content: base64({ themeColorHue: 100 }) } };
      }
      if (call.path === `${API}/git/ref/heads/main`) return { body: { object: { sha: "remote-new" } } };
      return { status: 404, body: {} };
    });

    await expect(
      updateOptions(gh, site, { themeColorHue: 200 }, { expectedParentSha: "local-base" }),
    ).rejects.toMatchObject({
      code: "commit_conflict",
      message: "仓库刚才有新提交，设置还没有保存。请刷新后重试。",
      details: { localPaths: ["src/data/site.json"] },
    });
    expect(calls.filter((call) => call.method === "PATCH")).toHaveLength(0);
  });

  it("merges options into latest site.json and commits with the expected parent", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path.startsWith(`${API}/contents/src/data/site.json`)) {
        return { body: { type: "file", content: base64({ themeColorHue: 100, analytics: { id: "remote-site", showOnSite: false } }) } };
      }
      if (call.path === `${API}/git/ref/heads/main`) return { body: { object: { sha: "head-2" } } };
      if (call.path === `${API}/git/commits/head-2`) return { body: { sha: "head-2", tree: { sha: "tree-2" } } };
      if (call.path === `${API}/git/blobs`) return { body: { sha: "blob" } };
      if (call.path === `${API}/git/trees`) return { body: { sha: "tree-3" } };
      if (call.path === `${API}/git/commits`) return { body: { sha: "commit-3" } };
      if (call.path === `${API}/git/refs/heads/main`) return { body: {} };
      return { status: 404, body: {} };
    });

    const result = await updateOptions(
      gh,
      site,
      { "features.rss": false, themeColorHue: 200 },
      { expectedParentSha: "head-2" },
    );
    expect(result).toMatchObject({ previousSha: "head-2", commitSha: "commit-3", files: 1 });
    const tree = calls.find((call) => call.path === `${API}/git/trees`);
    const body = tree?.body as { base_tree: string; tree: { path: string; sha?: string | null; content?: string }[] };
    expect(body.base_tree).toBe("tree-2");
    expect(body.tree[0]?.path).toBe("src/data/site.json");
    // 文本文件内联进 create tree，避免并发 POST blob 触发 GitHub 二级限流
    expect(calls.some((call) => call.path === `${API}/git/blobs`)).toBe(false);
    const written = JSON.parse(body.tree[0]?.content ?? "null");
    expect(written).toEqual({ themeColorHue: 200, analytics: { id: "remote-site", showOnSite: false }, features: { rss: false } });
  });
});

describe("getSite REST fallback headSha", () => {
  it("captures HEAD first and reads every file at that immutable commit", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === "/graphql") return { status: 500, body: { message: "graphql unavailable" } };
      if (call.path.startsWith(`${API}/actions/runs`)) return { body: { workflow_runs: [] } };
      if (call.path === `${API}/git/ref/heads/main`) return { body: { object: { sha: "head-rest" } } };
      if (call.path.startsWith(`${API}/contents/src/data/profile.json?ref=head-rest`)) {
        return { body: { type: "file", content: btoa("{}") } };
      }
      if (call.path.startsWith(`${API}/contents/src/data/site.json?ref=head-rest`)) {
        return { body: { type: "file", content: btoa("{}") } };
      }
      if (call.path.startsWith(`${API}/contents/src/content/posts?ref=head-rest`)) return { body: [] };
      if (call.path.startsWith(`${API}/contents/src/content/projects?ref=head-rest`)) return { body: [] };
      return { status: 404, body: { message: "not found" } };
    });

    const state = await getSite(gh, site);
    expect(state.headSha).toBe("head-rest");
    const refIndex = calls.findIndex((call) => call.path === `${API}/git/ref/heads/main`);
    const contentCalls = calls.filter((call) => call.path.includes("/contents/"));
    expect(refIndex).toBeGreaterThanOrEqual(0);
    expect(contentCalls.length).toBeGreaterThanOrEqual(4);
    expect(contentCalls.every((call) => call.path.includes("?ref=head-rest"))).toBe(true);
    const firstContentIndex = calls.findIndex((call) => call.path.includes("/contents/"));
    expect(refIndex).toBeLessThan(firstContentIndex);
    expect(calls.some((call) => call.path.includes("?ref=main"))).toBe(false);
  });
});
