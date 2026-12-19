import { describe, expect, it } from "vitest";
import { fromBase64, toBase64 } from "../src/github";
import { applyTheme, applyThemeWithResult, connectSite, createSite, listSites, migrateContentChanges, readManifest, siteUrl } from "../src/site";
import { getThemeFiles } from "../src/themes";
import { makeGitHub, manifest } from "./helpers";

const b64 = (text: string) => btoa(text);
const themesJson = JSON.stringify({
  themes: [{ id: "fuwari", name: "Fuwari", dir: "themes/fuwari" }],
});

function themeServer() {
  let repoChecks = 0;
  return (call: { method: string; path: string; body: unknown }) => {
    if (call.path === "/user") return { body: { login: "student", name: "S", avatar_url: "" } };
    if (call.path === "/repos/student/student.github.io") {
      repoChecks += 1;
      return repoChecks === 1
        ? { status: 404, body: { message: "not found" } }
        : { body: { name: "student.github.io", default_branch: "main", private: false } };
    }
    if (call.path === "/repos/skeleton/template/generate") return { status: 201, body: {} };
    if (call.path.startsWith("/repos/themes/themes/contents/themes.json")) {
      return { body: { content: b64(themesJson), type: "file" } };
    }
    if (call.path.startsWith("/repos/themes/themes/git/trees/main")) {
      return {
        body: {
          tree: [
            { path: "themes/fuwari/.site.json", type: "blob", sha: "a" },
            { path: "themes/fuwari/astro.config.mjs", type: "blob", sha: "b" },
            { path: "themes/fuwari/.github/workflows/x.yml", type: "blob", sha: "c" },
            { path: "themes/sphere/.site.json", type: "blob", sha: "d" },
          ],
        },
      };
    }
    if (call.path === "/repos/themes/themes/git/blobs/a") return { body: { content: b64(JSON.stringify(manifest)) } };
    if (call.path === "/repos/themes/themes/git/blobs/b") return { body: { content: b64("export default {}") } };
    if (call.path === "/repos/student/student.github.io/git/ref/heads/main") return { body: { object: { sha: "p" } } };
    if (call.path === "/repos/student/student.github.io/git/commits/p") return { body: { sha: "p", tree: { sha: "t0" } } };
    if (call.path === "/repos/student/student.github.io/git/blobs") return { body: { sha: "newblob" } };
    if (call.path === "/repos/student/student.github.io/git/trees") return { body: { sha: "t1" } };
    if (call.path === "/repos/student/student.github.io/git/commits") return { body: { sha: "c1" } };
    if (call.path === "/repos/student/student.github.io/git/refs/heads/main") return { body: {} };
    if (call.path === "/repos/student/student.github.io/pages") return { status: 201, body: {} };
    if (call.path.startsWith("/repos/student/student.github.io/contents/.site.json")) {
      return { body: { content: b64(JSON.stringify(manifest)), type: "file" } };
    }
    return { status: 404, body: { message: "not found" } };
  };
}

describe("siteUrl", () => {
  it("readManifest pins an explicit ref and URL-encodes it", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/student/site/contents/.site.json"))
        return { body: { content: btoa(JSON.stringify(manifest)), type: "file" } };
      return { status: 404, body: { message: "not found" } };
    });
    const loaded = await readManifest(gh, "student", "site", "abc/../x y");
    expect(loaded.name).toBe("Fuwari");
    expect(calls).toEqual([
      {
        method: "GET",
        path: "/repos/student/site/contents/.site.json?ref=abc%2F..%2Fx%20y",
        body: undefined,
      },
    ]);
  });

  it("uses the root for user sites", () => {
    expect(siteUrl("GakkiLov3", "gakkilov3.github.io")).toBe("https://gakkilov3.github.io/");
  });

  it("uses a subpath for project sites", () => {
    expect(siteUrl("student", "my-site")).toBe("https://student.github.io/my-site/");
  });
});

describe("themes", () => {
  it("lists a theme's files without the prefix and skips .github", async () => {
    const { gh } = makeGitHub(themeServer());
    const files = await getThemeFiles(gh, "themes", "themes", "themes/fuwari");
    expect(files.map((file) => file.path).sort()).toEqual([".site.json", "astro.config.mjs"]);
  });

  it("reads text blobs in GraphQL batches and falls back to REST only for binary blobs", async () => {
    const tree = Array.from({ length: 51 }, (_, index) => ({
      path: `themes/batch/file-${String(index).padStart(2, "0")}.txt`,
      type: "blob",
      sha: `sha-${index}`,
    }));
    tree.push({ path: "themes/batch/logo.png", type: "blob", sha: "binary-logo" });
    const { gh, calls } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/themes/themes/git/trees/main")) return { body: { tree } };
      if (call.path === "/graphql" && call.method === "POST") {
        const body = call.body as { variables?: Record<string, string> };
        const variables = body.variables ?? {};
        const repository: Record<string, { text: string | null; isBinary: boolean }> = {};
        for (const [key, sha] of Object.entries(variables)) {
          const index = key.slice(1);
          repository[`b${index}`] = sha === "binary-logo"
            ? { text: null, isBinary: true }
            : { text: `content-${sha}`, isBinary: false };
        }
        return { body: { data: { repository } } };
      }
      if (call.path === "/repos/themes/themes/git/blobs/binary-logo") {
        return { body: { content: b64("PNG-BYTES") } };
      }
      return { status: 404, body: { message: "not found" } };
    });
    const files = await getThemeFiles(gh, "themes", "themes", "themes/batch");
    expect(files).toHaveLength(52);
    expect(files[0]?.path).toBe("file-00.txt");
    expect(fromBase64(files[0]!.content.base64)).toBe("content-sha-0");
    expect(files[50]?.path).toBe("file-50.txt");
    expect(fromBase64(files[50]!.content.base64)).toBe("content-sha-50");
    expect(files[51]?.path).toBe("logo.png");
    expect(files[51]?.content.base64).toBe(b64("PNG-BYTES"));
    expect(calls.filter((call) => call.path === "/graphql")).toHaveLength(2);
    expect(calls.filter((call) => call.path.includes("/git/blobs/")).map((call) => call.path)).toEqual([
      "/repos/themes/themes/git/blobs/binary-logo",
    ]);
  });

  it("falls back to REST for all remaining blobs when GraphQL returns errors", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/themes/themes/git/trees/main")) {
        return {
          body: {
            tree: [
              { path: "themes/fallback/.site.json", type: "blob", sha: "a" },
              { path: "themes/fallback/astro.config.mjs", type: "blob", sha: "b" },
            ],
          },
        };
      }
      if (call.path === "/graphql") return { body: { errors: [{ message: "GraphQL disabled" }] } };
      if (call.path === "/repos/themes/themes/git/blobs/a") return { body: { content: b64("A") } };
      if (call.path === "/repos/themes/themes/git/blobs/b") return { body: { content: b64("B") } };
      return { status: 404, body: { message: "not found" } };
    });
    const files = await getThemeFiles(gh, "themes", "themes", "themes/fallback");
    expect(files.map((file) => fromBase64(file.content.base64)).sort()).toEqual(["A", "B"]);
    expect(calls.filter((call) => call.path === "/graphql")).toHaveLength(1);
    expect(calls.filter((call) => call.path.includes("/git/blobs/"))).toHaveLength(2);
  });
});

describe("createSite", () => {
  it("generates from the skeleton and copies the theme in one commit", async () => {
    const { gh, calls } = makeGitHub(themeServer());

    const site = await createSite(gh, {
      skeleton: { owner: "skeleton", repo: "template" },
      themes: { owner: "themes", repo: "themes" },
      themeId: "fuwari",
      repoName: "student.github.io",
    });

    expect(site.url).toBe("https://student.github.io/");
    expect(site.manifest.name).toBe("Fuwari");

    const generate = calls.find((call) => call.path.endsWith("/generate"));
    expect(generate?.body).toMatchObject({ owner: "student", name: "student.github.io", private: false });

    const tree = calls.find((call) => call.path === "/repos/student/student.github.io/git/trees");
    const entries = (tree?.body as { tree: { path: string; content?: string; sha?: string | null }[] }).tree;
    const paths = entries.map((entry) => entry.path);
    expect(paths.sort()).toEqual([".colophon/theme-files.json", ".site.json", "AGENTS.md", "astro.config.mjs"]);
    // 文本文件内联到 create tree 的 content 中，不再逐个 POST blobs
    expect(calls.some((call) => call.path === "/repos/student/student.github.io/git/blobs")).toBe(false);
    const guide = entries.find((entry) => entry.path === "AGENTS.md")?.content;
    expect(guide).toContain("<!-- colophon:agents-guide:start -->");
    expect(guide).toContain("Colophon 站点 — Agent 指南");
    expect(guide).toContain("src/content/posts/*.md");
    expect(guide).toContain("https://student.github.io/");

    expect(calls.some((call) => call.path === "/repos/student/student.github.io/pages")).toBe(true);
  });

  it("refuses to overwrite an existing repo", async () => {
    const { gh } = makeGitHub((call) => {
      if (call.path === "/user") return { body: { login: "student", name: "S", avatar_url: "" } };
      if (call.path === "/repos/student/student.github.io") return { body: { name: "x" } };
      if (call.path.startsWith("/repos/student/student.github.io/contents/.site.json")) return { status: 404, body: {} };
      return { status: 404, body: {} };
    });

    await expect(
      createSite(gh, {
        skeleton: { owner: "skeleton", repo: "template" },
        themes: { owner: "themes", repo: "themes" },
        themeId: "fuwari",
        repoName: "student.github.io",
      }),
    ).rejects.toMatchObject({ code: "repo_exists" });
  });

  it("fails clearly when the theme does not exist", async () => {
    const { gh } = makeGitHub(themeServer());

    await expect(
      createSite(gh, {
        skeleton: { owner: "skeleton", repo: "template" },
        themes: { owner: "themes", repo: "themes" },
        themeId: "missing",
        repoName: "student.github.io",
      }),
    ).rejects.toEqual(expect.objectContaining({ code: "template_unavailable" }));
  });
});

describe("applyTheme", () => {
  const sphereManifest = {
    name: "Astro Sphere",
    build: { packageManager: "npm" as const, node: "20", command: "npm run build", output: "dist", rewriteBase: true },
    content: {
      posts: "src/content/blog",
      projects: "src/content/projects",
      profile: "src/data/profile.json",
    },
    postFields: ["title", "published", "description", "tags", "cover"],
  };

  const profile = { name: "Student", tagline: "", avatar: "", bio: "", email: "", social: [] };
  const post = "---\ntitle: \"Hello\"\npublished: 2026-01-01\ndescription: \"\"\ntags: []\ncover: \"\"\n---\n\nBody\n";

  function server() {
    return (call: { method: string; path: string; body: unknown }) => {
      if (call.path.startsWith("/repos/student/student.github.io/contents/src/data/profile.json")) {
        return { body: { content: btoa(JSON.stringify(profile)), type: "file" } };
      }
      if (call.path.startsWith("/repos/student/student.github.io/contents/src/data/site.json")) {
        return { body: { content: btoa(JSON.stringify({ themeColorHue: 300 })), type: "file" } };
      }
      if (call.path.startsWith("/repos/student/student.github.io/contents/src/content/posts")) {
        if (call.path.includes("hello.md")) return { body: { content: btoa(post), type: "file" } };
        return { body: [{ name: "hello.md", path: "src/content/posts/hello.md", type: "file" }] };
      }
      if (call.path.startsWith("/repos/student/student.github.io/contents/src/content/projects")) {
        return { body: [] };
      }
      if (call.path.startsWith("/repos/student/student.github.io/actions/runs")) {
        return { body: { workflow_runs: [] } };
      }
      if (call.path.startsWith("/repos/themes/themes/contents/themes.json")) {
        return {
          body: {
            content: btoa(JSON.stringify({ themes: [{ id: "sphere", name: "Astro Sphere", dir: "themes/sphere" }] })),
            type: "file",
          },
        };
      }
      if (call.path.startsWith("/repos/themes/themes/git/trees/main")) {
        return {
          body: {
            tree: [
              { path: "themes/sphere/.site.json", type: "blob", sha: "m" },
              { path: "themes/sphere/astro.config.mjs", type: "blob", sha: "a" },
              { path: "themes/sphere/src/content/blog/sample.md", type: "blob", sha: "s" },
              { path: "themes/sphere/src/data/profile.json", type: "blob", sha: "p" },
              { path: "themes/sphere/src/data/site.json", type: "blob", sha: "o" },
            ],
          },
        };
      }
      if (call.path === "/repos/themes/themes/git/blobs/m")
        return { body: { content: btoa(JSON.stringify(sphereManifest)) } };
      if (call.path === "/repos/themes/themes/git/blobs/a") return { body: { content: btoa("export default {}") } };
      if (call.path === "/repos/themes/themes/git/blobs/s") return { body: { content: btoa("sample") } };
      if (call.path === "/repos/themes/themes/git/blobs/p") return { body: { content: btoa("{}") } };
      if (call.path === "/repos/themes/themes/git/blobs/o")
        return { body: { content: btoa(JSON.stringify({ themeColorHue: 250, lang: "zh_CN" })) } };
      if (call.path.startsWith("/repos/student/student.github.io/git/trees/main")) {
        return {
          body: {
            tree: [
              { path: ".site.json", type: "blob" },
              { path: "astro.config.mjs", type: "blob" },
              { path: "src/content/posts/hello.md", type: "blob" },
              { path: "src/data/profile.json", type: "blob" },
            ],
          },
        };
      }
      if (call.path === "/repos/student/student.github.io/git/ref/heads/main") return { body: { object: { sha: "p1" } } };
      if (call.path === "/repos/student/student.github.io/git/commits/p1")
        return { body: { sha: "p1", tree: { sha: "t0" } } };
      if (call.path === "/repos/student/student.github.io/git/blobs") return { body: { sha: "blob" } };
      if (call.path === "/repos/student/student.github.io/git/trees") return { body: { sha: "t1" } };
      if (call.path === "/repos/student/student.github.io/git/commits") return { body: { sha: "c1" } };
      if (call.path === "/repos/student/student.github.io/git/refs/heads/main") return { body: {} };
      if (call.path.startsWith("/repos/student/student.github.io/contents/.site.json"))
        return { body: { content: btoa(JSON.stringify(sphereManifest)), type: "file" } };
      return { status: 404, body: { message: "not found" } };
    };
  }

  it("moves content to the new theme's directories and drops the old ones", async () => {
    const { gh, calls } = makeGitHub(server());
    const next = await applyTheme(
      gh,
      {
        owner: "student",
        repo: "student.github.io",
        branch: "main",
        manifest: {
          name: "Fuwari",
          build: { packageManager: "pnpm", node: "22", command: "pnpm build", output: "dist" },
          content: { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" },
          postFields: ["title", "published", "description", "tags", "cover"],
        },
        url: "https://student.github.io/",
        isUserSite: true,
      },
      { themes: { owner: "themes", repo: "themes" }, themeId: "sphere" },
    );

    expect(next.manifest.name).toBe("Astro Sphere");

    const tree = calls.find((call) => call.path === "/repos/student/student.github.io/git/trees");
    const entries = (tree?.body as { tree: { path: string; sha: string | null }[] }).tree;
    const byPath = new Map(entries.map((entry) => [entry.path, entry.sha]));

    expect(byPath.get("src/content/blog/hello.md")).not.toBeNull();
    expect(byPath.get("src/content/posts/hello.md")).toBeNull();
    expect(byPath.has("themes/sphere/src/content/blog/sample.md")).toBe(false);
    expect(byPath.has("src/content/blog/sample.md")).toBe(false);
    expect(byPath.get(".site.json")).not.toBeNull();
  });

  it("rejects a stale expectedParentSha before switching theme", async () => {
    const { gh, calls } = makeGitHub(server());
    const fuwariSite = {
      owner: "student",
      repo: "student.github.io",
      branch: "main",
      manifest: {
        name: "Fuwari",
        build: { packageManager: "pnpm" as const, node: "22", command: "pnpm build", output: "dist" },
        content: { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" },
        postFields: ["title", "published", "description", "tags", "cover"],
      },
      url: "https://student.github.io/",
      isUserSite: true,
    };

    await expect(
      applyTheme(
        gh,
        fuwariSite,
        { themes: { owner: "themes", repo: "themes" }, themeId: "sphere" },
        { expectedParentSha: "old-base" },
      ),
    ).rejects.toMatchObject({
      code: "commit_conflict",
      message: "仓库刚才有新提交，主题还没有切换。请刷新后重试。",
      details: { expectedParentSha: "old-base", localPaths: expect.arrayContaining([".site.json", "src/data/site.json"]) },
    });
    expect(calls.filter((call) => call.method === "PATCH")).toHaveLength(0);
  });

  it("applyThemeWithResult returns the site and commit details for switch and update messages", async () => {
    const fuwariSite = {
      owner: "student",
      repo: "student.github.io",
      branch: "main",
      manifest: {
        id: "fuwari",
        name: "Fuwari",
        build: { packageManager: "pnpm" as const, node: "22", command: "pnpm build", output: "dist" },
        content: { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" },
        postFields: ["title", "published", "description", "tags", "cover"],
      },
      url: "https://student.github.io/",
      isUserSite: true,
    };
    const first = makeGitHub(server());
    const switched = await applyThemeWithResult(
      first.gh,
      fuwariSite,
      { themes: { owner: "themes", repo: "themes" }, themeId: "sphere" },
      { expectedParentSha: "p1" },
    );
    expect(switched.site.manifest.name).toBe("Astro Sphere");
    expect(switched.commit).toMatchObject({ commitSha: "c1", previousSha: "p1" });
    expect(switched.commit.files).toBeGreaterThan(0);
    const switchCommit = first.calls.find(
      (call) => call.method === "POST" && call.path === "/repos/student/student.github.io/git/commits",
    );
    expect((switchCommit?.body as { message?: string }).message).toBe("colophon: switch theme to sphere");
    expect(
      first.calls.some(
        (call) => call.method === "GET" && call.path === "/repos/student/student.github.io/contents/.site.json?ref=c1",
      ),
    ).toBe(true);

    const second = makeGitHub(server());
    const updated = await applyThemeWithResult(
      second.gh,
      { ...fuwariSite, manifest: { ...fuwariSite.manifest, id: "sphere", name: "Astro Sphere" } },
      { themes: { owner: "themes", repo: "themes" }, themeId: "sphere" },
      { expectedParentSha: "p1" },
    );
    expect(updated.commit).toMatchObject({ commitSha: "c1", previousSha: "p1" });
    const updateCommit = second.calls.find(
      (call) => call.method === "POST" && call.path === "/repos/student/student.github.io/git/commits",
    );
    expect((updateCommit?.body as { message?: string }).message).toBe("colophon: update theme sphere");
  });

  it("keeps the student's site options over the new theme's defaults", async () => {
    const { gh, calls } = makeGitHub(server());
    await applyTheme(
      gh,
      {
        owner: "student",
        repo: "student.github.io",
        branch: "main",
        manifest: {
          name: "Fuwari",
          build: { packageManager: "pnpm", node: "22", command: "pnpm build", output: "dist" },
          content: { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" },
          postFields: ["title", "published", "description", "tags", "cover"],
        },
        url: "https://student.github.io/",
        isUserSite: true,
      },
      { themes: { owner: "themes", repo: "themes" }, themeId: "sphere" },
    );

    const tree = calls.find((call) => call.method === "POST" && call.path === "/repos/student/student.github.io/git/trees");
    const entries = (tree?.body as { tree: { path: string; content?: string }[] }).tree;
    const written = entries
      .filter((entry) => typeof entry.content === "string")
      .map((entry) => {
        try {
          return JSON.parse(entry.content!) as Record<string, unknown>;
        } catch {
          return null;
        }
      })
      .find((value) => value && Object.prototype.hasOwnProperty.call(value, "themeColorHue"));

    // 学生设的 300 要留下，新主题带来的 lang 要补上
    expect(written).toEqual({ themeColorHue: 300, lang: "zh_CN" });
  });

  it("migrates an old Sphere site from src/content/blog to src/content/posts in one commit on theme update", async () => {
    const newSphereManifest = {
      id: "sphere",
      name: "Astro Sphere",
      build: { packageManager: "npm" as const, node: "20", command: "npm run build", output: "dist", rewriteBase: true },
      content: {
        posts: "src/content/posts",
        projects: "src/content/projects",
        profile: "src/data/profile.json",
      },
      postFields: ["title", "published", "description", "tags", "cover"],
    };

    const draftPost = "---\ntitle: \"Draft\"\npublished: 2026-01-02\ndescription: \"\"\ntags: []\ncover: \"\"\ndraft: true\ncustomField: keep-me\n---\n\nSecret draft\n";
    const conflictPost = "---\ntitle: \"Old Conflict\"\npublished: 2026-01-03\ndescription: \"\"\ntags: []\ncover: \"\"\n---\n\nOld\n";
    const brokenPost = "---\ntitle: [unterminated\n---\n";
    const nestedAsset = "PNGDATA";
    const blobIds = new Map<string, string>();
    let blobSeq = 0;

    const { gh, calls } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/student/student.github.io/contents/src/data/profile.json")) {
        return { body: { content: btoa(JSON.stringify(profile)), type: "file" } };
      }
      if (call.path.startsWith("/repos/student/student.github.io/contents/src/data/site.json")) {
        return { body: { content: btoa(JSON.stringify({ lang: "zh_CN" })), type: "file" } };
      }
      if (call.path.startsWith("/repos/student/student.github.io/contents/src/content/blog")) {
        if (call.path.includes("hello.md")) return { body: { content: btoa(draftPost), type: "file" } };
        if (call.path.includes("conflict.md")) return { body: { content: btoa(conflictPost), type: "file" } };
        if (call.path.includes("broken.md")) return { body: { content: btoa(brokenPost), type: "file" } };
        return {
          body: [
            { name: "hello.md", path: "src/content/blog/hello.md", type: "file" },
            { name: "conflict.md", path: "src/content/blog/conflict.md", type: "file" },
            { name: "broken.md", path: "src/content/blog/broken.md", type: "file" },
          ],
        };
      }
      if (call.path.startsWith("/repos/student/student.github.io/contents/src/content/projects")) {
        return { body: [] };
      }
      if (call.path.startsWith("/repos/student/student.github.io/actions/runs")) {
        return { body: { workflow_runs: [] } };
      }
      if (call.path.startsWith("/repos/themes/themes/contents/themes.json")) {
        return {
          body: {
            content: btoa(JSON.stringify({ themes: [{ id: "sphere", name: "Astro Sphere", dir: "themes/sphere" }] })),
            type: "file",
          },
        };
      }
      if (call.path.startsWith("/repos/themes/themes/git/trees/main")) {
        return {
          body: {
            tree: [
              { path: "themes/sphere/.site.json", type: "blob", sha: "m2" },
              { path: "themes/sphere/src/content/config.ts", type: "blob", sha: "cfg" },
              { path: "themes/sphere/src/content/posts/sample.md", type: "blob", sha: "sample" },
              { path: "themes/sphere/src/data/profile.json", type: "blob", sha: "p" },
              { path: "themes/sphere/src/data/site.json", type: "blob", sha: "o" },
            ],
          },
        };
      }
      if (call.path === "/repos/themes/themes/git/blobs/m2") return { body: { content: btoa(JSON.stringify(newSphereManifest)) } };
      if (call.path === "/repos/themes/themes/git/blobs/cfg") return { body: { content: btoa("export const collections = {}") } };
      if (call.path === "/repos/themes/themes/git/blobs/sample") return { body: { content: btoa("sample") } };
      if (call.path === "/repos/themes/themes/git/blobs/p") return { body: { content: btoa("{}") } };
      if (call.path === "/repos/themes/themes/git/blobs/o") return { body: { content: btoa(JSON.stringify({ lang: "zh_CN" })) } };
      if (call.path.startsWith("/repos/student/student.github.io/git/trees/main")) {
        return {
          body: {
            tree: [
              { path: ".site.json", type: "blob", sha: "oldm" },
              { path: "src/content/blog/hello.md", type: "blob", sha: "h1" },
              { path: "src/content/blog/broken.md", type: "blob", sha: "b1" },
              { path: "src/content/blog/nested/pic.png", type: "blob", sha: "n1" },
              { path: "src/content/blog/conflict.md", type: "blob", sha: "c_old" },
              { path: "src/content/posts/conflict.md", type: "blob", sha: "c_new" },
              { path: "src/content/blog/same.md", type: "blob", sha: "same_sha" },
              { path: "src/content/posts/same.md", type: "blob", sha: "same_sha" },
              { path: "src/data/profile.json", type: "blob", sha: "pr" },
            ],
          },
        };
      }
      if (call.path === "/repos/student/student.github.io/git/blobs/h1") return { body: { content: btoa(draftPost) } };
      if (call.path === "/repos/student/student.github.io/git/blobs/b1") return { body: { content: btoa(brokenPost) } };
      if (call.path === "/repos/student/student.github.io/git/blobs/n1") return { body: { content: btoa(nestedAsset) } };
      if (call.path === "/repos/student/student.github.io/git/ref/heads/main") return { body: { object: { sha: "p1" } } };
      if (call.path === "/repos/student/student.github.io/git/commits/p1") return { body: { sha: "p1", tree: { sha: "t0" } } };
      if (call.path === "/repos/student/student.github.io/git/blobs") {
        blobSeq += 1;
        const id = `blob_${blobSeq}`;
        blobIds.set(id, atob((call.body as { content: string }).content));
        return { body: { sha: id } };
      }
      if (call.path === "/repos/student/student.github.io/git/trees") return { body: { sha: "t1" } };
      if (call.path === "/repos/student/student.github.io/git/commits") return { body: { sha: "c1" } };
      if (call.path === "/repos/student/student.github.io/git/refs/heads/main") return { body: {} };
      if (call.path.startsWith("/repos/student/student.github.io/contents/.site.json")) {
        return { body: { content: btoa(JSON.stringify(newSphereManifest)), type: "file" } };
      }
      return { status: 404, body: { message: "not found" } };
    });

    const next = await applyTheme(
      gh,
      {
        owner: "student",
        repo: "student.github.io",
        branch: "main",
        manifest: { ...sphereManifest, id: "sphere" },
        url: "https://student.github.io/",
        isUserSite: true,
      },
      { themes: { owner: "themes", repo: "themes" }, themeId: "sphere" },
    );

    expect(next.manifest.content.posts).toBe("src/content/posts");

    // 必须是一次提交完成搬家与主题文件更新
    const commits = calls.filter((call) => call.method === "POST" && call.path === "/repos/student/student.github.io/git/commits");
    expect(commits).toHaveLength(1);
    expect((commits[0]?.body as { message: string }).message).toBe("colophon: update theme sphere");

    const tree = calls.find((call) => call.method === "POST" && call.path === "/repos/student/student.github.io/git/trees");
    const entries = (tree?.body as { tree: { path: string; sha?: string | null; content?: string }[] }).tree;
    const byPath = new Map(entries.map((entry) => [entry.path, entry]));
    const valueOf = (path: string): string | null => {
      const entry = byPath.get(path);
      if (!entry) return null;
      if (typeof entry.content === "string") return entry.content;
      if (entry.sha) return blobIds.get(entry.sha) ?? null;
      return null;
    };

    // 正常文章按原始字节搬家（保留 draft: true 与 customField）且删除旧路径
    expect(valueOf("src/content/posts/hello.md")).toBe(draftPost);
    expect(byPath.get("src/content/blog/hello.md")?.sha).toBeNull();

    // 损坏的文章与嵌套资源原样搬家，绝不静默丢弃
    expect(valueOf("src/content/posts/broken.md")).toBe(brokenPost);
    expect(byPath.get("src/content/blog/broken.md")?.sha).toBeNull();
    expect(valueOf("src/content/posts/nested/pic.png")).toBe(nestedAsset);
    expect(byPath.get("src/content/blog/nested/pic.png")?.sha).toBeNull();

    // 已解析文章与目标目录已有不同文件冲突时，绝不覆盖也不删旧文件
    expect(byPath.has("src/content/posts/conflict.md")).toBe(false);
    expect(byPath.has("src/content/blog/conflict.md")).toBe(false);

    // 内容完全一致的重复文件：清理旧副本、不重写目标
    expect(byPath.has("src/content/posts/same.md")).toBe(false);
    expect(byPath.get("src/content/blog/same.md")?.sha).toBeNull();

    // 目录未变的 profile.json 不被重写
    expect(byPath.has("src/data/profile.json")).toBe(false);

    // 主题示例文章不被写进学生仓库
    expect(byPath.has("src/content/posts/sample.md")).toBe(false);
  });

  it("does not rewrite posts, projects or profile when content directories are unchanged", async () => {
    const { gh, calls } = makeGitHub(() => ({ status: 404, body: {} }));
    const site = {
      owner: "student",
      repo: "student.github.io",
      branch: "main",
      manifest: {
        id: "fuwari",
        name: "Fuwari",
        build: { packageManager: "pnpm" as const, node: "22", command: "pnpm build", output: "dist" },
        content: { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" },
        postFields: ["title"],
      },
      url: "https://student.github.io/",
      isUserSite: true,
    };
    const changes = await migrateContentChanges(
      gh,
      site,
      {
        posts: [{ slug: "a", title: "A", published: "2026-01-01", description: "", tags: [], cover: "", body: "x" }],
        projects: [{ slug: "p", title: "P", cover: "", link: "", description: "", order: 1, body: "" }],
        profile,
      },
      { posts: "/src/content/posts/", projects: "src/content/projects/", profile: "src/data/profile.json" },
      [
        { path: "src/content/posts/a.md", sha: "s1" },
        { path: "src/content/projects/p.md", sha: "s2" },
        { path: "src/data/profile.json", sha: "s3" },
      ],
    );
    expect(changes).toEqual([]);
    expect(calls).toHaveLength(0);
  });

  it("moves profile.json byte-for-byte when profile path changes and handles 0 posts", async () => {
    const rawProfile = JSON.stringify({ ...profile, extra: "preserved" });
    const { gh } = makeGitHub((call) => {
      if (call.path === "/repos/student/student.github.io/git/blobs/pr1") {
        return { body: { content: btoa(rawProfile) } };
      }
      return { status: 404, body: {} };
    });
    const site = {
      owner: "student",
      repo: "student.github.io",
      branch: "main",
      manifest: {
        name: "Old",
        build: { packageManager: "npm" as const, node: "20", command: "npm run build", output: "dist" },
        content: { posts: "src/content/blog", projects: "src/content/projects", profile: "src/profile.json" },
        postFields: ["title"],
      },
      url: "https://student.github.io/",
      isUserSite: true,
    };
    const changes = await migrateContentChanges(
      gh,
      site,
      { posts: [], projects: [], profile },
      { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" },
      [{ path: "src/profile.json", sha: "pr1" }],
    );
    expect(changes).toEqual([
      { path: "src/data/profile.json", content: { base64: btoa(rawProfile) } },
      { path: "src/profile.json", content: null },
    ]);
  });

  it("refuses applyTheme when git tree is truncated or target manifest lacks content paths", async () => {
    const { gh: ghTrunc } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/student/student.github.io/git/trees/main")) {
        return { body: { tree: [], truncated: true } };
      }
      return server()(call);
    });
    const baseSite = {
      owner: "student",
      repo: "student.github.io",
      branch: "main",
      manifest: {
        name: "Fuwari",
        build: { packageManager: "pnpm" as const, node: "22", command: "pnpm build", output: "dist" },
        content: { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" },
        postFields: ["title"],
      },
      url: "https://student.github.io/",
      isUserSite: true,
    };
    await expect(
      applyTheme(ghTrunc, baseSite, { themes: { owner: "themes", repo: "themes" }, themeId: "sphere" }),
    ).rejects.toMatchObject({ code: "unknown" });

    const { gh: ghBadManifest } = makeGitHub((call) => {
      if (call.path === "/repos/themes/themes/git/blobs/m") {
        return { body: { content: btoa(JSON.stringify({ name: "Broken" })) } };
      }
      return server()(call);
    });
    await expect(
      applyTheme(ghBadManifest, baseSite, { themes: { owner: "themes", repo: "themes" }, themeId: "sphere" }),
    ).rejects.toMatchObject({ code: "invalid_manifest" });
  });

  it("preserves existing src/content/spec/about.md across multi-theme cleanup, seeds starter when missing, and cleans zombie public/robots.txt", async () => {
    const starterAbout = "---\n---\nStarter about\n";
    const baseSite = {
      owner: "student",
      repo: "student.github.io",
      branch: "main",
      manifest: {
        id: "fuwari",
        name: "Fuwari",
        build: { packageManager: "pnpm" as const, node: "22", command: "pnpm build", output: "dist" },
        content: { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" },
        postFields: ["title"],
      },
      url: "https://student.github.io/",
      isUserSite: true,
    };

    const withSpecServer = (hasExistingSpec: boolean) => {
      const base = server();
      const writtenBlobs = new Map<string, string>();
      let seq = 0;
      const handler = (call: { method: string; path: string; body: unknown }) => {
        if (call.path.startsWith("/repos/themes/themes/contents/themes.json")) {
          return {
            body: {
              content: btoa(
                JSON.stringify({
                  themes: [
                    { id: "fuwari", name: "Fuwari", dir: "themes/fuwari" },
                    { id: "sphere", name: "Astro Sphere", dir: "themes/sphere" },
                  ],
                }),
              ),
              type: "file",
            },
          };
        }
        if (call.path.startsWith("/repos/themes/themes/git/trees/main")) {
          return {
            body: {
              tree: [
                { path: "themes/fuwari/.site.json", type: "blob", sha: "fm" },
                { path: "themes/fuwari/src/content/spec/about.md", type: "blob", sha: "fsp" },
                { path: "themes/fuwari/src/content/spec/custom.md", type: "blob", sha: "fcustom" },
                { path: "themes/fuwari/src/old-fuwari.ts", type: "blob", sha: "fold" },
                { path: "themes/sphere/.site.json", type: "blob", sha: "m" },
                { path: "themes/sphere/astro.config.mjs", type: "blob", sha: "a" },
                { path: "themes/sphere/src/content/spec/about.md", type: "blob", sha: "sp" },
                { path: "themes/sphere/src/data/profile.json", type: "blob", sha: "p" },
                { path: "themes/sphere/src/data/site.json", type: "blob", sha: "o" },
              ],
            },
          };
        }
        if (call.path === "/repos/themes/themes/git/blobs/sp") {
          return { body: { content: btoa(starterAbout) } };
        }
        if (call.path.startsWith("/repos/student/student.github.io/git/trees/main")) {
          const entries = [
            { path: ".site.json", type: "blob" },
            { path: "astro.config.mjs", type: "blob" },
            { path: "src/old-fuwari.ts", type: "blob" },
            { path: "public/robots.txt", type: "blob" },
            { path: "src/pages/notes/tag/[tag].astro", type: "blob" },
            { path: "src/content/posts/hello.md", type: "blob" },
            { path: "src/data/profile.json", type: "blob" },
          ];
          if (hasExistingSpec) {
            entries.push({ path: "src/content/spec/about.md", type: "blob" });
            entries.push({ path: "src/content/spec/custom.md", type: "blob" });
          }
          return { body: { tree: entries } };
        }
        if (call.method === "POST" && call.path === "/repos/student/student.github.io/git/blobs") {
          seq += 1;
          const sha = `blob_${seq}`;
          writtenBlobs.set(sha, fromBase64((call.body as { content: string }).content));
          return { body: { sha } };
        }
        return base(call);
      };
      return { handler, writtenBlobs };
    };

    // Case 1: student already has about.md -> must NOT overwrite or delete it even though fuwari stale scan lists it
    const keepSrv = withSpecServer(true);
    const runKeep = makeGitHub(keepSrv.handler);
    await applyTheme(runKeep.gh, baseSite, { themes: { owner: "themes", repo: "themes" }, themeId: "sphere" });
    const treeKeep = runKeep.calls.find((call) => call.path === "/repos/student/student.github.io/git/trees");
    const entriesKeep = (treeKeep?.body as { tree: { path: string; sha: string | null }[] }).tree;
    const byPathKeep = new Map(entriesKeep.map((e) => [e.path, e.sha]));
    expect(byPathKeep.has("src/content/spec/about.md")).toBe(false);
    expect(byPathKeep.has("src/content/spec/custom.md")).toBe(false);
    // Stale theme file and deprecated static public/robots.txt ARE deleted
    expect(byPathKeep.get("src/old-fuwari.ts")).toBeNull();
    expect(byPathKeep.get("public/robots.txt")).toBeNull();
    expect(byPathKeep.get("src/pages/notes/tag/[tag].astro")).toBeNull();

    // Case 2: legacy student repo lacks about.md -> seed starter with exact content
    const seedSrv = withSpecServer(false);
    const runSeed = makeGitHub(seedSrv.handler);
    await applyTheme(runSeed.gh, baseSite, { themes: { owner: "themes", repo: "themes" }, themeId: "sphere" });
    const treeSeed = runSeed.calls.find((call) => call.path === "/repos/student/student.github.io/git/trees");
    const entriesSeed = (treeSeed?.body as { tree: { path: string; sha?: string | null; content?: string }[] }).tree;
    const seedEntry = entriesSeed.find((entry) => entry.path === "src/content/spec/about.md");
    expect(seedEntry?.content).toBe(starterAbout);
    expect(seedEntry?.sha).toBeUndefined();
    expect(entriesSeed.find((entry) => entry.path === "public/robots.txt")?.sha).toBeNull();
  });

  it("deep-merges nested site.json defaults and never deletes site.json if a target theme omits it", async () => {
    const baseSite = {
      owner: "student",
      repo: "student.github.io",
      branch: "main",
      manifest: {
        id: "fuwari",
        name: "Fuwari",
        build: { packageManager: "pnpm" as const, node: "22", command: "pnpm build", output: "dist" },
        content: { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" },
        postFields: ["title", "published", "description", "tags", "cover"],
      },
      url: "https://student.github.io/",
      isUserSite: true,
    };

    const runScenario = async (targetHasSiteJson: boolean) => {
      const base = server();
      const writtenBlobs = new Map<string, string>();
      let seq = 0;
      const handler = (call: { method: string; path: string; body: unknown }) => {
        if (call.path.startsWith("/repos/student/student.github.io/contents/src/data/site.json")) {
          return {
            body: {
              content: toBase64(
                JSON.stringify({
                  themeColorHue: 300,
                  features: { rss: false, robots: false },
                  menu: [{ label: "首页", href: "/" }],
                }),
              ),
              type: "file",
            },
          };
        }
        if (call.path.startsWith("/repos/themes/themes/contents/themes.json")) {
          return {
            body: {
              content: btoa(
                JSON.stringify({
                  themes: [
                    { id: "fuwari", name: "Fuwari", dir: "themes/fuwari" },
                    { id: "sphere", name: "Astro Sphere", dir: "themes/sphere" },
                  ],
                }),
              ),
              type: "file",
            },
          };
        }
        if (call.path.startsWith("/repos/themes/themes/git/trees/main")) {
          const tree = [
            { path: "themes/fuwari/.site.json", type: "blob", sha: "fm" },
            { path: "themes/fuwari/src/data/site.json", type: "blob", sha: "fo" },
            { path: "themes/sphere/.site.json", type: "blob", sha: "m" },
            { path: "themes/sphere/astro.config.mjs", type: "blob", sha: "a" },
            { path: "themes/sphere/src/data/profile.json", type: "blob", sha: "p" },
          ];
          if (targetHasSiteJson) {
            tree.push({ path: "themes/sphere/src/data/site.json", type: "blob", sha: "o" });
          }
          return { body: { tree } };
        }
        if (call.path === "/repos/themes/themes/git/blobs/o") {
          return {
            body: {
              content: btoa(
                JSON.stringify({
                  themeColorHue: 250,
                  lang: "zh_CN",
                  features: { rss: true, katex: true },
                }),
              ),
            },
          };
        }
        if (call.path.startsWith("/repos/student/student.github.io/git/trees/main")) {
          return {
            body: {
              tree: [
                { path: ".site.json", type: "blob" },
                { path: "astro.config.mjs", type: "blob" },
                { path: "src/content/posts/hello.md", type: "blob" },
                { path: "src/data/profile.json", type: "blob" },
                { path: "src/data/site.json", type: "blob" },
              ],
            },
          };
        }
        if (call.method === "POST" && call.path === "/repos/student/student.github.io/git/blobs") {
          seq += 1;
          const sha = `blob_${seq}`;
          writtenBlobs.set(sha, fromBase64((call.body as { content: string }).content));
          return { body: { sha } };
        }
        return base(call);
      };

      const { gh, calls } = makeGitHub(handler);
      await applyTheme(gh, baseSite, { themes: { owner: "themes", repo: "themes" }, themeId: "sphere" });
      const tree = calls.find((call) => call.path === "/repos/student/student.github.io/git/trees");
      const entries = (tree?.body as { tree: { path: string; sha?: string | null; content?: string }[] }).tree;
      const byPath = new Map(entries.map((e) => [e.path, e]));
      const textOf = (path: string): string | null => {
        const entry = byPath.get(path);
        if (!entry) return null;
        if (typeof entry.content === "string") return entry.content;
        if (entry.sha) return writtenBlobs.get(entry.sha) ?? null;
        return null;
      };
      return { byPath, textOf };
    };

    // Case 1: target ships site.json -> backfills nested features.katex without overwriting student's rss:false / robots:false
    const withDefaults = await runScenario(true);
    expect(withDefaults.textOf("src/data/site.json")).toEqual(expect.any(String));
    const merged = JSON.parse(withDefaults.textOf("src/data/site.json")!);
    expect(merged).toEqual({
      themeColorHue: 300,
      lang: "zh_CN",
      features: { rss: false, katex: true, robots: false },
      menu: [{ label: "首页", href: "/" }],
    });

    // Case 2: target omits site.json while old theme lists it -> student's site.json is NOT deleted
    const withoutDefaults = await runScenario(false);
    expect(withoutDefaults.byPath.has("src/data/site.json")).toBe(true);
    expect(withoutDefaults.byPath.get("src/data/site.json")?.sha).not.toBeNull();
    expect(JSON.parse(withoutDefaults.textOf("src/data/site.json")!)).toMatchObject({ themeColorHue: 300 });
  });

});

describe("listSites", () => {
  it("lists public repos with .site.json and follows pagination", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path !== "/graphql") return { status: 404, body: { message: "not found" } };
      const cursor = (call.body as { variables?: { cursor?: string | null } }).variables?.cursor ?? null;
      if (!cursor) {
        return {
          body: {
            data: {
              viewer: {
                login: "student",
                repositories: {
                  nodes: [
                    {
                      name: "my-site",
                      description: "My corner of the web",
                      updatedAt: "2026-12-15T08:00:00Z",
                      isArchived: false,
                      manifest: { oid: "a" },
                    },
                    {
                      name: "old-notes",
                      description: null,
                      updatedAt: "2026-12-14T08:00:00Z",
                      isArchived: false,
                      manifest: null,
                    },
                  ],
                  pageInfo: { hasNextPage: true, endCursor: "page-2" },
                },
              },
            },
          },
        };
      }
      return {
        body: {
          data: {
            viewer: {
              login: "student",
              repositories: {
                nodes: [
                  {
                    name: "my-site",
                    description: "duplicate",
                    updatedAt: "2026-12-15T08:00:00Z",
                    manifest: { oid: "a" },
                  },
                  {
                    name: "notes",
                    description: null,
                    updatedAt: "2026-12-13T08:00:00Z",
                    manifest: { oid: "b" },
                  },
                ],
                pageInfo: { hasNextPage: false, endCursor: null },
              },
            },
          },
        },
      };
    });

    const sites = await listSites(gh);

    expect(sites).toEqual([
      {
        owner: "student",
        repo: "my-site",
        url: "https://student.github.io/my-site/",
        description: "My corner of the web",
        updatedAt: "2026-12-15T08:00:00Z",
      },
      {
        owner: "student",
        repo: "notes",
        url: "https://student.github.io/notes/",
        updatedAt: "2026-12-13T08:00:00Z",
      },
    ]);
    expect(calls).toHaveLength(2);
    const second = calls[1]!;
    expect((second.body as { variables: { cursor: string } }).variables.cursor).toBe("page-2");
    const graphqlBodies = calls.map((call) => JSON.stringify(call.body));
    expect(graphqlBodies[0]).toContain("isArchived");
  });

  it("omits archived repositories even when they contain .site.json, without blocking active duplicates", async () => {
    const { gh } = makeGitHub((call) => {
      if (call.path !== "/graphql") return { status: 404, body: { message: "not found" } };
      const cursor = (call.body as { variables?: { cursor?: string | null } }).variables?.cursor ?? null;
      const nodes = cursor
        ? [
            { name: "legacy-site", description: "archived", updatedAt: "2026-12-16T08:00:00Z", isArchived: true, manifest: { oid: "legacy" } },
            { name: "live-site", description: "live", updatedAt: "2026-12-15T08:00:00Z", isArchived: false, manifest: { oid: "live" } },
          ]
        : [
            { name: "demo-legacy", description: "archived", updatedAt: "2026-12-17T08:00:00Z", isArchived: true, manifest: { oid: "old" } },
            { name: "archived-no-manifest", description: null, updatedAt: "2026-12-17T08:00:00Z", isArchived: true, manifest: null },
          ];
      return {
        body: {
          data: {
            viewer: {
              login: "student",
              repositories: {
                nodes,
                pageInfo: cursor ? { hasNextPage: false, endCursor: null } : { hasNextPage: true, endCursor: "page-2" },
              },
            },
          },
        },
      };
    });
    const sites = await listSites(gh);
    expect(sites.map((site) => site.repo)).toEqual(["live-site"]);
  });

  it("connectSite rejects an archived repository before reading the manifest", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === "/repos/student/legacy-site") {
        return {
          body: {
            name: "legacy-site",
            default_branch: "main",
            private: false,
            archived: true,
            html_url: "https://github.com/student/legacy-site",
            owner: { login: "student" },
          },
        };
      }
      return { status: 404, body: { message: "not found" } };
    });
    await expect(connectSite(gh, "student", "legacy-site")).rejects.toMatchObject({ code: "repo_archived" });
    expect(calls.some((call) => call.path.includes("/contents/.site.json"))).toBe(false);
  });
});
