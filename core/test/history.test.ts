import { describe, expect, it } from "vitest";
import { makeGitHub } from "./helpers";
import { describeCommit, diffTrees, contentRoots } from "../src/history";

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

  it("writes files whose content changed or that only exist in the target", () => {
    const plan = diffTrees(tree({ "a.md": "1", "b.md": "1" }), tree({ "a.md": "2", "c.md": "1" }));
    expect(plan.write).toEqual([
      { path: "a.md", sha: "2" },
      { path: "c.md", sha: "1" },
    ]);
    expect(plan.remove).toEqual(["b.md"]);
  });

  it("does nothing when the trees match", () => {
    expect(diffTrees(tree({ "a.md": "1" }), tree({ "a.md": "1" }))).toEqual({ write: [], remove: [] });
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

  it("recognises the build-time apply theme message", () => {
    expect(describeCommit("colophon: apply theme fuwari")).toEqual({ kind: "theme", files: 0 });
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
  const tree = (entries: Record<string, string>) => ({
    body: { tree: Object.entries(entries).map(([path, sha]) => ({ path, sha, type: "blob" })) },
  });

  function server(manifestAtTarget: unknown, current: Record<string, string>, target: Record<string, string>) {
    return (call: { path: string }) => {
      if (call.path.startsWith("/repos/o/r/contents/.site.json")) {
        return { body: { content: b64(JSON.stringify(manifestAtTarget)), type: "file" } };
      }
      if (call.path.startsWith("/repos/o/r/git/trees/main")) return tree(current);
      if (call.path.includes("/git/trees/")) return tree(target);
      return { status: 404, body: { message: "not found" } };
    };
  }

  it("writes and deletes the right files inside the content roots", async () => {
    const { planRollback } = await import("../src/history");
    const { gh } = makeGitHub(
      server(
        site.manifest,
        { "src/content/posts/a.md": "1", "src/content/posts/gone.md": "x", "src/pages/index.astro": "p" },
        { "src/content/posts/a.md": "2", "src/content/posts/new.md": "y" },
      ),
    );
    const plan = await planRollback(gh, site, "abc1234");
    expect(plan.write).toEqual([
      { path: "src/content/posts/a.md", sha: "2" },
      { path: "src/content/posts/new.md", sha: "y" },
    ]);
    expect(plan.remove).toEqual(["src/content/posts/gone.md"]);
  });

  it("refuses when the target was published with a different content layout", async () => {
    const { planRollback } = await import("../src/history");
    const sphereManifest = {
      ...site.manifest,
      name: "Sphere",
      content: { posts: "src/content/blog", projects: "src/content/projects", profile: "src/data/profile.json" },
    };
    const { gh } = makeGitHub(server(sphereManifest, { "src/content/posts/a.md": "1" }, { "src/content/blog/a.md": "1" }));
    await expect(planRollback(gh, site, "abc1234")).rejects.toMatchObject({ code: "unknown" });
  });
});
