import { describe, expect, it } from "vitest";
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
