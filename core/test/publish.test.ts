import { describe, expect, it } from "vitest";
import { toBase64 } from "../src/github";
import { commitChangesDetailed, publish } from "../src/publish";
import { CoreError } from "../src/errors";
import { makeGitHub, site } from "./helpers";

const API = "/repos/student/student.github.io";

describe("publish", () => {
  it("writes every change in one commit", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === `${API}/git/ref/heads/main`) return { body: { object: { sha: "parent" } } };
      if (call.path === `${API}/git/commits/parent`) return { body: { sha: "parent", tree: { sha: "base-tree" } } };
      if (call.path === `${API}/git/blobs`) return { body: { sha: `blob-${calls.length}` } };
      if (call.path === `${API}/git/trees`) return { body: { sha: "new-tree" } };
      if (call.path === `${API}/git/commits`) return { body: { sha: "new-commit" } };
      if (call.path === `${API}/git/refs/heads/main`) return { body: {} };
      return { status: 404, body: { message: "not found" } };
    });

    const result = await publish(gh, site, [
      { path: "src/content/posts/a.md", content: "---\ntitle: a\n---\n" },
      { path: "src/content/posts/b.md", content: "---\ntitle: b\n---\n" },
      { path: "src/content/posts/old.md", content: null },
      { path: "src/data/profile.json", content: "{}\n" },
    ]);

    expect(result).toEqual({ commitSha: "new-commit", files: 4 });

    const tree = calls.find((call) => call.path === `${API}/git/trees`);
    const body = tree?.body as { base_tree: string; tree: { path: string; sha: string | null }[] };
    expect(body.base_tree).toBe("base-tree");
    expect(body.tree.map((entry) => entry.path)).toEqual([
      "src/content/posts/a.md",
      "src/content/posts/b.md",
      "src/content/posts/old.md",
      "src/data/profile.json",
    ]);
    expect(body.tree[2]?.sha).toBeNull();

    const commit = calls.find((call) => call.method === "POST" && call.path === `${API}/git/commits`);
    expect((commit?.body as { parents: string[] }).parents).toEqual(["parent"]);

    const patched = calls.find((call) => call.method === "PATCH");
    expect(patched?.body).toMatchObject({ sha: "new-commit", force: false });
  });

  it("inlines UTF-8 text into the tree and only creates blobs serially for binary files", async () => {
    let blobPosts = 0;
    const blobBodies: string[] = [];
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === `${API}/git/ref/heads/main`) return { body: { object: { sha: "parent" } } };
      if (call.path === `${API}/git/commits/parent`) return { body: { sha: "parent", tree: { sha: "base-tree" } } };
      if (call.path === `${API}/git/blobs`) {
        blobPosts += 1;
        blobBodies.push((call.body as { content: string }).content);
        return { body: { sha: `blob-${blobPosts}` } };
      }
      if (call.path === `${API}/git/trees`) return { body: { sha: "new-tree" } };
      if (call.path === `${API}/git/commits`) return { body: { sha: "new-commit" } };
      if (call.path === `${API}/git/refs/heads/main`) return { body: {} };
      return { status: 404, body: { message: "not found" } };
    });
    const binaryBase64 = btoa("\x89PNG\r\n\x1a\n\x00DATA");
    const textBase64 = toBase64("中文正文\n");
    const result = await commitChangesDetailed(gh, site, [
      { path: "src/content/posts/a.md", content: "hello" },
      { path: "src/content/posts/b.md", content: { base64: textBase64 } },
      { path: "src/content/posts/pic.png", content: { base64: binaryBase64 } },
      { path: "src/content/posts/old.md", content: null },
    ], "mixed upload");
    expect(result).toEqual({ commitSha: "new-commit", previousSha: "parent", files: 4 });
    const tree = calls.find((call) => call.method === "POST" && call.path === `${API}/git/trees`);
    const entries = (tree?.body as { tree: { path: string; sha?: string | null; content?: string }[] }).tree;
    expect(entries[0]).toMatchObject({ path: "src/content/posts/a.md", content: "hello" });
    expect(entries[0]?.sha).toBeUndefined();
    expect(entries[1]).toMatchObject({ path: "src/content/posts/b.md", content: "中文正文\n" });
    expect(entries[1]?.sha).toBeUndefined();
    expect(entries[2]).toMatchObject({ path: "src/content/posts/pic.png", sha: "blob-1" });
    expect(entries[2]?.content).toBeUndefined();
    expect(entries[3]).toMatchObject({ path: "src/content/posts/old.md", sha: null });
    expect(blobPosts).toBe(1);
    expect(blobBodies).toEqual([binaryBase64]);
    const blobCall = calls.find((call) => call.method === "POST" && call.path === `${API}/git/blobs`);
    expect((blobCall?.body as { encoding: string }).encoding).toBe("base64");
  });

  it("does nothing when there are no changes", async () => {
    const { gh } = makeGitHub(() => ({ status: 500 }));
    expect(await publish(gh, site, [])).toBeNull();
  });

  it("refuses to touch theme files", async () => {
    const { gh } = makeGitHub(() => ({ status: 500 }));
    await expect(
      publish(gh, site, [{ path: "astro.config.mjs", content: "hack" }]),
    ).rejects.toBeInstanceOf(CoreError);
  });

  it("does not blindly replay stale changes after a ref conflict", async () => {
    let patches = 0;
    const { gh } = makeGitHub((call) => {
      if (call.path === `${API}/git/ref/heads/main`) return { body: { object: { sha: "parent" } } };
      if (call.path === `${API}/git/commits/parent`) return { body: { sha: "parent", tree: { sha: "base-tree" } } };
      if (call.path === `${API}/git/blobs`) return { body: { sha: "blob" } };
      if (call.path === `${API}/git/trees`) return { body: { sha: "new-tree" } };
      if (call.path === `${API}/git/commits`) return { body: { sha: "new-commit" } };
      if (call.path === `${API}/git/refs/heads/main`) {
        patches += 1;
        return { status: 422, body: { message: "Update is not a fast forward" } };
      }
      return { status: 404, body: {} };
    });

    await expect(publish(gh, site, [{ path: "src/content/posts/a.md", content: "x" }])).rejects.toMatchObject({
      code: "commit_conflict",
    });
    expect(patches).toBe(1);
  });

  it("commitChangesDetailed returns previousSha and rejects stale expectedParentSha without retrying", async () => {
    let patches = 0;
    const { gh } = makeGitHub((call) => {
      if (call.path === `${API}/git/ref/heads/main`) return { body: { object: { sha: "head-2" } } };
      if (call.path === `${API}/git/commits/head-2`) return { body: { sha: "head-2", tree: { sha: "t2" } } };
      if (call.path === `${API}/git/blobs`) return { body: { sha: "b1" } };
      if (call.path === `${API}/git/trees`) return { body: { sha: "t3" } };
      if (call.path === `${API}/git/commits`) return { body: { sha: "c3" } };
      if (call.path === `${API}/git/refs/heads/main`) {
        patches += 1;
        return patches === 1 ? { status: 422, body: { message: "not fast forward" } } : { body: {} };
      }
      return { status: 404, body: {} };
    });

    await expect(
      commitChangesDetailed(gh, site, [{ path: "src/content/posts/a.md", content: "x" }], "msg", {
        expectedParentSha: "head-1",
      }),
    ).rejects.toMatchObject({ code: "commit_conflict" });
    expect(patches).toBe(0);

    // When expectedParentSha matches GET ref but PATCH 422s concurrently, do NOT retry onto new HEAD
    await expect(
      commitChangesDetailed(gh, site, [{ path: "src/content/posts/a.md", content: "x" }], "msg", {
        expectedParentSha: "head-2",
      }),
    ).rejects.toMatchObject({ code: "commit_conflict" });
    expect(patches).toBe(1);

    // Without conflict, returns exact previousSha
    const ok = await commitChangesDetailed(gh, site, [{ path: "src/content/posts/a.md", content: "x" }], "msg", {
      expectedParentSha: "head-2",
    });
    expect(ok).toEqual({ commitSha: "c3", previousSha: "head-2", files: 1 });
  });
});

describe("network", () => {
  it("bypasses the browser cache", async () => {
    const seen: RequestInit[] = [];
    const gh = new (await import("../src/github")).GitHub({
      token: "t",
      fetchImpl: (async (_input: RequestInfo | URL, init?: RequestInit) => {
        seen.push(init ?? {});
        return new Response("{}", { status: 200 });
      }) as typeof fetch,
    });
    await gh.request("GET", "/user");
    expect(seen[0]?.cache).toBe("no-store");
  });
});
