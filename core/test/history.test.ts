import { describe, expect, it } from "vitest";
import { makeGitHub } from "./helpers";
import { describeCommit, diffTrees, contentRoots, requiresTypedRollbackConfirm } from "../src/history";

describe("describeCommit", () => {
  it("reads the file count out of a publish message", () => {
    expect(describeCommit("colophon: update 2 (2 files)")).toEqual({ kind: "publish", files: 2 });
    expect(describeCommit("colophon: update 1 (1 file)")).toEqual({ kind: "publish", files: 1 });
  });

  it("recognises theme switches, rollbacks and settings", () => {
    expect(describeCommit("colophon: switch theme to fuwari")).toEqual({ kind: "theme", files: 0 });
    expect(describeCommit("colophon: roll back to 0b45c17")).toEqual({ kind: "rollback", files: 0 });
    expect(describeCommit("colophon: update site options")).toEqual({ kind: "settings", files: 1 });
  });

  it("ignores anything we did not write", () => {
    expect(describeCommit("Initial commit")).toEqual({ kind: "other", files: 0 });
  });
});

describe("diffTrees", () => {
  const tree = (entries: Record<string, string>) => new Map(Object.entries(entries));

  it("splits and sorts restored, overwritten and deleted files with currentCount", () => {
    const plan = diffTrees(
      tree({ "z.md": "1", "a.md": "1", "b.md": "1" }),
      tree({ "m.md": "1", "a.md": "2", "c.md": "1" }),
    );
    expect(plan.restore).toEqual([
      { path: "c.md", sha: "1" },
      { path: "m.md", sha: "1" },
    ]);
    expect(plan.overwrite).toEqual([{ path: "a.md", sha: "2" }]);
    expect(plan.write).toEqual([
      { path: "a.md", sha: "2" },
      { path: "c.md", sha: "1" },
      { path: "m.md", sha: "1" },
    ]);
    expect(plan.remove).toEqual(["b.md", "z.md"]);
    expect(plan.currentCount).toBe(3);
  });

  it("does nothing when the trees match", () => {
    expect(diffTrees(tree({ "a.md": "1" }), tree({ "a.md": "1" }))).toEqual({
      write: [],
      restore: [],
      overwrite: [],
      remove: [],
      currentCount: 1,
    });
  });
});

describe("requiresTypedRollbackConfirm", () => {
  it("requires typed confirmation at >=3 deletions or >50% of current content", () => {
    expect(requiresTypedRollbackConfirm({ remove: [], currentCount: 6 })).toBe(false);
    expect(requiresTypedRollbackConfirm({ remove: ["a.md"], currentCount: 6 })).toBe(false);
    expect(requiresTypedRollbackConfirm({ remove: ["a.md", "b.md"], currentCount: 6 })).toBe(false);
    expect(requiresTypedRollbackConfirm({ remove: ["a.md", "b.md"], currentCount: 4 })).toBe(false); // exactly 50%
    expect(requiresTypedRollbackConfirm({ remove: ["a.md", "b.md"], currentCount: 3 })).toBe(true); // >50%
    expect(requiresTypedRollbackConfirm({ remove: ["a.md"], currentCount: 1 })).toBe(true); // 100% > 50%
    expect(requiresTypedRollbackConfirm({ remove: ["a.md"], currentCount: 2 })).toBe(false); // 50%
    expect(requiresTypedRollbackConfirm({ remove: ["a.md", "b.md", "c.md"], currentCount: 20 })).toBe(true); // >=3
    expect(requiresTypedRollbackConfirm({ remove: ["a.md"], currentCount: 0 })).toBe(false);
    expect(requiresTypedRollbackConfirm({ remove: ["src/content/notes/a.md"], currentCount: 20, removesNotes: true })).toBe(true);
  });
});

describe("contentRoots", () => {
  it("covers posts, projects, profile and site settings only", () => {
    const roots = contentRoots({
      owner: "o",
      repo: "r",
      branch: "main",
      url: "https://o.github.io/r/",
      isUserSite: false,
      manifest: {
        name: "T",
        build: { packageManager: "pnpm", node: "22", command: "pnpm build", output: "dist" },
        content: { posts: "src/content/posts/", projects: "src/content/projects/", profile: "src/data/profile.json" },
        postFields: ["title"],
      },
    });
    expect(roots).toEqual(["src/content/posts", "src/content/projects", "src/data/profile.json", "src/data/site.json"]);
  });
});

describe("describeCommit on the shapes we actually write", () => {
  it("reads a publish that also deleted files", () => {
    expect(describeCommit("colophon: update 3 (2 files, delete 1)")).toEqual({ kind: "publish", files: 2 });
  });

  it("recognises the build-time apply theme and update theme messages", () => {
    expect(describeCommit("colophon: apply theme fuwari")).toEqual({ kind: "theme", files: 0 });
    expect(describeCommit("colophon: update theme sphere")).toEqual({ kind: "theme", files: 0 });
  });
});

describe("planRollback", () => {
  const site = {
    owner: "o",
    repo: "r",
    branch: "main",
    url: "https://o.github.io/r/",
    isUserSite: false,
    manifest: {
      name: "Fuwari",
      build: { packageManager: "pnpm" as const, node: "22", command: "pnpm build", output: "dist" },
      content: { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" },
      postFields: ["title"],
    },
  };

  const b64 = (text: string) => btoa(text);
  const tree = (entries: Record<string, string>, extra: { path: string; sha: string; type: string }[] = []) => ({
    body: {
      tree: [
        ...Object.entries(entries).map(([path, sha]) => ({ path, sha, type: "blob" })),
        ...extra,
      ],
    },
  });

  function server(
    manifestAtTarget: unknown,
    current: Record<string, string>,
    target: Record<string, string>,
    extraCurrent: { path: string; sha: string; type: string }[] = [],
    manifestAtBase: unknown = site.manifest,
  ) {
    return (call: { path: string }) => {
      if (call.path.startsWith("/repos/o/r/contents/.site.json")) {
        const manifest = call.path.includes("ref=headsha") ? manifestAtBase : manifestAtTarget;
        return { body: { content: b64(JSON.stringify(manifest)), type: "file" } };
      }
      if (call.path === "/repos/o/r/git/ref/heads/main") {
        return { body: { object: { sha: "headsha" } } };
      }
      if (call.path.startsWith("/repos/o/r/git/trees/headsha")) return tree(current, extraCurrent);
      if (call.path.includes("/git/trees/")) return tree(target);
      return { status: 404, body: { message: "not found" } };
    };
  }

  it("writes and deletes the right files inside the content roots and ignores non-content/tree entries in currentCount", async () => {
    const { planRollback } = await import("../src/history");
    const { gh } = makeGitHub(
      server(
        site.manifest,
        { "src/content/posts/a.md": "1", "src/content/posts/gone.md": "x", "src/pages/index.astro": "p" },
        { "src/content/posts/a.md": "2", "src/content/posts/new.md": "y" },
        [{ path: "src/content/posts", sha: "dirsha", type: "tree" }],
      ),
    );
    const plan = await planRollback(gh, site, "abc1234");
    expect(plan.baseSha).toBe("headsha");
    expect(plan.restore).toEqual([{ path: "src/content/posts/new.md", sha: "y" }]);
    expect(plan.overwrite).toEqual([{ path: "src/content/posts/a.md", sha: "2" }]);
    expect(plan.write).toEqual([
      { path: "src/content/posts/a.md", sha: "2" },
      { path: "src/content/posts/new.md", sha: "y" },
    ]);
    expect(plan.remove).toEqual(["src/content/posts/gone.md"]);
    expect(plan.currentCount).toBe(2);
  });

  it("refuses when the target was published with a different content layout and explains switching themes", async () => {
    const { planRollback } = await import("../src/history");
    const sphereManifest = {
      ...site.manifest,
      name: "Sphere",
      content: { posts: "src/content/blog", projects: "src/content/projects", profile: "src/data/profile.json" },
    };
    const { gh } = makeGitHub(server(sphereManifest, { "src/content/posts/a.md": "1" }, { "src/content/blog/a.md": "1" }));
    await expect(planRollback(gh, site, "abc1234")).rejects.toMatchObject({
      code: "unknown",
      message: expect.stringMatching(/切回那套主题/),
    });
  });

  it("refuses rolling back to another theme even when content directories are unified", async () => {
    const { planRollback } = await import("../src/history");
    const fuwariSite = { ...site, manifest: { ...site.manifest, id: "fuwari", name: "Fuwari" } };
    const unifiedSphereManifest = {
      ...site.manifest,
      id: "sphere",
      name: "Astro Sphere",
      content: { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" },
    };
    const { gh } = makeGitHub(
      server(
        unifiedSphereManifest,
        { "src/content/posts/a.md": "2", "src/content/posts/extra.md": "e" },
        { "src/content/posts/a.md": "1" },
        [],
        fuwariSite.manifest,
      ),
    );
    await expect(planRollback(gh, fuwariSite, "abc1234")).rejects.toMatchObject({
      code: "unknown",
      message: expect.stringMatching(/切回那套主题/),
    });
  });
});

describe("rollbackTo", () => {
  const site = {
    owner: "o",
    repo: "r",
    branch: "main",
    url: "https://o.github.io/r/",
    isUserSite: false,
    manifest: {
      name: "Fuwari",
      build: { packageManager: "pnpm" as const, node: "22", command: "pnpm build", output: "dist" },
      content: { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" },
      postFields: ["title"],
    },
  };

  const b64 = (text: string) => btoa(text);
  const blobs = (entries: Record<string, string>) => ({
    body: { tree: Object.entries(entries).map(([path, sha]) => ({ path, sha, type: "blob" })) },
  });

  function server(manifest: unknown) {
    const calls: { method: string; path: string; body: unknown }[] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, path: url.pathname + url.search, body });

      const reply = (payload: unknown, status = 200) =>
        new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });

      if (url.pathname === "/repos/o/r/contents/.site.json") {
        if (url.searchParams.get("ref") === "p1") {
          return reply({ content: b64(JSON.stringify(site.manifest)), type: "file" });
        }
        return manifest === null ? reply({ message: "Not Found" }, 404) : reply({ content: b64(JSON.stringify(manifest)), type: "file" });
      }
      if (url.pathname.startsWith("/repos/o/r/git/trees/p1")) {
        return reply(blobs({ "src/content/posts/a.md": "c1", "src/content/posts/gone.md": "c2" }).body);
      }
      if (url.pathname.startsWith("/repos/o/r/git/trees/abc1234")) {
        return reply(blobs({ "src/content/posts/a.md": "t1" }).body);
      }
      if (url.pathname.startsWith("/repos/o/r/git/trees/same123")) {
        return reply(blobs({ "src/content/posts/a.md": "c1", "src/content/posts/gone.md": "c2" }).body);
      }
      if (url.pathname === "/repos/o/r/git/blobs/t1") return reply({ content: b64("new body"), encoding: "base64" });
      if (url.pathname === "/repos/o/r/git/ref/heads/main") return reply({ object: { sha: "p1" } });
      if (url.pathname === "/repos/o/r/git/commits/p1") return reply({ sha: "p1", tree: { sha: "t0" } });
      if (url.pathname === "/repos/o/r/git/blobs") return reply({ sha: "newblob" });
      if (url.pathname === "/repos/o/r/git/trees") return reply({ sha: "t1new" });
      if (url.pathname === "/repos/o/r/git/commits") return reply({ sha: "c9", tree: { sha: "t1new" } });
      if (url.pathname === "/repos/o/r/git/refs/heads/main") return reply({});
      return reply({ message: "not found" }, 404);
    }) as typeof fetch;
    return { fetchImpl, calls };
  }

  it("writes a new commit with the target blobs and deletes what the target lacks", async () => {
    const { rollbackTo } = await import("../src/history");
    const { GitHub } = await import("../src/github");
    const { fetchImpl, calls } = server(site.manifest);

    const result = await rollbackTo(new GitHub({ token: "t", fetchImpl }), site, "abc1234");
    expect(result).toEqual({ commitSha: "c9", previousSha: "p1", files: 2 });

    const commit = calls.find((call) => call.method === "POST" && call.path === "/repos/o/r/git/commits");
    expect((commit?.body as { message: string }).message).toBe("colophon: roll back to abc1234");

    const patch = calls.find((call) => call.method === "PATCH" && call.path === "/repos/o/r/git/refs/heads/main");
    expect((patch?.body as { force: boolean }).force).toBe(false);

    const tree = calls.find((call) => call.method === "POST" && call.path === "/repos/o/r/git/trees");
    const entries = (tree?.body as { tree: { path: string; sha?: string | null; content?: string }[] }).tree;
    expect(entries).toContainEqual(expect.objectContaining({ path: "src/content/posts/gone.md", sha: null }));
    expect(entries).toContainEqual(expect.objectContaining({ path: "src/content/posts/a.md", content: "new body" }));
    expect(calls.some((call) => call.method === "POST" && call.path === "/repos/o/r/git/blobs")).toBe(false);
  });

  it("refuses to roll back when the target has no manifest to compare", async () => {
    const { rollbackTo } = await import("../src/history");
    const { GitHub } = await import("../src/github");
    const { fetchImpl, calls } = server(null);

    await expect(rollbackTo(new GitHub({ token: "t", fetchImpl }), site, "abc1234")).rejects.toMatchObject({
      code: "unknown",
    });
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("refuses to roll back when HEAD moved since confirmation (TOCTOU guard) with zero writes", async () => {
    const { rollbackTo } = await import("../src/history");
    const { GitHub } = await import("../src/github");
    const { fetchImpl, calls } = server(site.manifest);

    await expect(
      rollbackTo(new GitHub({ token: "t", fetchImpl }), site, "abc1234", { expectedBaseSha: "older-head" }),
    ).rejects.toMatchObject({ code: "commit_conflict" });
    expect(calls.some((call) => call.method === "POST" || call.method === "PATCH")).toBe(false);
  });

  it("refuses identical-content and cross-theme rollbackTo with zero writes", async () => {
    const { rollbackTo } = await import("../src/history");
    const { GitHub } = await import("../src/github");

    const same = server(site.manifest);
    await expect(rollbackTo(new GitHub({ token: "t", fetchImpl: same.fetchImpl }), site, "same123")).rejects.toMatchObject({
      code: "unknown",
    });
    expect(same.calls.some((call) => call.method === "POST")).toBe(false);

    const cross = server({
      ...site.manifest,
      content: { posts: "src/content/blog", projects: "src/content/projects", profile: "src/data/profile.json" },
    });
    await expect(rollbackTo(new GitHub({ token: "t", fetchImpl: cross.fetchImpl }), site, "abc1234")).rejects.toMatchObject({
      code: "unknown",
      message: expect.stringMatching(/切回那套主题/),
    });
    expect(cross.calls.some((call) => call.method === "POST")).toBe(false);
  });
});
