import { GitHub, toBase64 } from "@colophon/core";

export const testManifest = {
  id: "fuwari",
  name: "Fuwari",
  build: { packageManager: "pnpm", node: "22", command: "pnpm build", output: "dist" },
  content: {
    posts: "src/content/posts",
    projects: "src/content/projects",
    profile: "src/data/profile.json",
  },
  postFields: ["title", "published", "description", "tags", "cover"],
  routes: [
    { path: "/", label: "首页" },
    { path: "/posts/", label: "文章" },
    { path: "/about/", label: "关于" },
  ],
  languages: ["zh_CN", "en"],
  options: [
    { key: "themeColorHue", label: "主题色", type: "number", default: 250, min: 0, max: 360 },
    { key: "features.rss", label: "RSS", type: "boolean", default: true },
  ],
};

const initialPost = `---\ntitle: "Hello"\npublished: 2026-12-01\ndescription: "First post"\ntags: ["start"]\ncover: ""\n---\n\nHello body.\n`;

export const testProfile = { name: "Demo", tagline: "Hello", avatar: "", bio: "Bio", email: "", social: [] };

export const testNotesManifest = {
  ...testManifest,
  content: { ...testManifest.content, notes: "src/content/notes" },
  capabilities: { catalog: 1, provides: ["notes"] },
};

const testSphereManifest = {
  ...testNotesManifest,
  id: "sphere",
  name: "Sphere",
  options: [
    { key: "postsPerPage", label: "每页文章", type: "number" as const, default: 8, min: 1, max: 50 },
    { key: "features.rss", label: "RSS", type: "boolean" as const, default: true },
  ],
  routes: [
    { path: "/", label: "首页", labelEn: "Home" },
    { path: "/posts/", label: "文章", labelEn: "Posts" },
    { path: "/notes/", label: "小笺", labelEn: "Notes" },
  ],
};

export const testCactusManifest = {
  ...testNotesManifest,
  id: "cactus",
  name: "Astro Cactus",
  options: [
    { key: "postsPerPage", label: "每页文章", type: "number" as const, default: 8, min: 1, max: 50 },
    { key: "features.katex", label: "数学公式", type: "boolean" as const, default: true, requires: "katex" },
  ],
  capabilities: { catalog: 1, provides: ["notes", "katex", "search"] },
  routes: [
    { path: "/", label: "首页", labelEn: "Home" },
    { path: "/notes/", label: "小笺", labelEn: "Notes" },
  ],
};

export interface FakeState {
  head: string;
  files: Map<string, string>;
  runs: {
    id: number;
    status: string;
    conclusion: string | null;
    created_at: string;
    updated_at: string;
    html_url: string;
    head_branch: string;
    head_sha: string;
  }[];
}

export function createFakeGitHub(options?: { includeActiveSites?: boolean }) {
  const state: FakeState = {
    head: "head1",
    files: new Map([
      [".site.json", JSON.stringify(testManifest)],
      ["src/data/profile.json", JSON.stringify(testProfile)],
      ["src/data/site.json", JSON.stringify({ lang: "zh_CN" })],
      ["src/content/posts/hello.md", initialPost],
    ]),
    runs: [],
  };
  const blobs = new Map<string, string>();
  const binaryPaths = new Set<string>();
  const commits = new Map<string, string>([["head1", "tree0"]]);
  const trees = new Map<string, { path: string; sha?: string | null; content?: string }[]>();
  let blobSeq = 0;
  let treeSeq = 0;
  let commitSeq = 0;
  const themeFiles = new Map<string, string>();
  const themeTree: { path: string; type: "blob"; sha: string }[] = [];
  const themeManifests: Record<string, unknown> = {
    fuwari: testManifest,
    sphere: testSphereManifest,
    cactus: testCactusManifest,
  };
  let themeSeq = 0;
  for (const [themeId, themeManifest] of Object.entries(themeManifests)) {
    const files: Record<string, string> = {
      ".site.json": JSON.stringify(themeManifest),
      "astro.config.mjs": `// ${themeId} config\n`,
      [`src/components/${themeId}/Badge.astro`]: `<span>${themeId}</span>\n`,
      "src/pages/index.astro": `---\n// ${themeId} home\n---\n`,
    };
    for (const [rel, content] of Object.entries(files)) {
      const sha = `theme-${themeId}-${(themeSeq += 1)}`;
      themeFiles.set(sha, content);
      themeTree.push({ path: `themes/${themeId}/${rel}`, type: "blob", sha });
    }
  }

  function dirListing(path: string) {
    const prefix = path.replace(/\/+$/, "") + "/";
    const children = new Map<string, string>();
    for (const key of state.files.keys()) {
      if (!key.startsWith(prefix)) continue;
      const rest = key.slice(prefix.length);
      const [first, ...remaining] = rest.split("/");
      if (!first) continue;
      if (remaining.length === 0) {
        children.set(first, "file");
      } else {
        // nested directory entry (core only reads flat markdown dirs)
        children.set(first, "dir");
      }
    }
    return [...children.entries()].map(([name, type]) => ({
      name,
      path: `${path.replace(/\/+$/, "")}/${name}`,
      type,
    }));
  }

  const calls: { method: string; path: string }[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const path = decodeURIComponent(url.pathname);
    calls.push({ method, path });
    const respond = (status: number, body?: unknown) =>
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      });

    if (path === "/graphql") {
      const body = JSON.parse(String(init?.body ?? "{}")) as { query?: string };
      if (body.query?.includes("ColophonSites")) {
        return respond(200, {
          data: {
            viewer: {
              login: "student",
              repositories: {
                nodes: [
                  ...(options?.includeActiveSites === false
                    ? []
                    : [
                        {
                          name: "my-site",
                          description: "My site",
                          updatedAt: "2026-12-18T00:00:00Z",
                          isArchived: false,
                          manifest: { oid: "manifest-oid" },
                        },
                      ]),
                  {
                    name: "legacy-site",
                    description: "Archived legacy site",
                    updatedAt: "2026-12-17T00:00:00Z",
                    isArchived: true,
                    manifest: { oid: "legacy-oid" },
                  },
                ],
                pageInfo: { hasNextPage: false, endCursor: null },
              },
            },
          },
        });
      }
      return respond(500, { message: "force REST fallback for tests" });
    }

    if (path === "/repos/GakkiLov3/colophon-themes/contents/themes.json") {
      return respond(200, {
        type: "file",
        content: toBase64(
          JSON.stringify({
            themes: [
              { id: "fuwari", name: "Fuwari", description: "温柔", demo: "https://example.com/demo/", dir: "themes/fuwari", role: "轻量经典", roleEn: "Lightweight classic", capabilities: ["notes", "katex", "search"] },
              { id: "sphere", name: "Sphere", description: "极简", dir: "themes/sphere", role: "极简黑白", roleEn: "Minimal monochrome", capabilities: ["notes", "katex", "search"] },
              { id: "cactus", name: "Astro Cactus", description: "仙人掌", dir: "themes/cactus", role: "极简博客", roleEn: "Minimal blog", capabilities: ["notes", "katex", "search"] },
            ],
          }),
        ),
      });
    }

    if (path === "/repos/GakkiLov3/colophon-themes/contents/capabilities.json") {
      return respond(200, {
        type: "file",
        content: toBase64(
          JSON.stringify({
            version: 1,
            capabilities: [
              { key: "notes", label: "小笺热力图", labelEn: "Notes heatmap", description: "小笺", descriptionEn: "Notes", tier: "floor" },
              { key: "katex", label: "KaTeX 公式", labelEn: "KaTeX math", description: "公式", descriptionEn: "Math", tier: "floor" },
              { key: "search", label: "站内搜索", labelEn: "Site search", description: "搜索", descriptionEn: "Search", tier: "floor" },
              { key: "readingTime", label: "阅读时间", labelEn: "Reading time", description: "估算", descriptionEn: "Estimate", tier: "extra" },
            ],
          }),
        ),
      });
    }

    if (path === "/repos/GakkiLov3/colophon-themes/git/trees/main") {
      return respond(200, { tree: themeTree, truncated: false });
    }
    const themeBlobMatch = path.match(/^\/repos\/GakkiLov3\/colophon-themes\/git\/blobs\/(.+)$/);
    if (themeBlobMatch) {
      const content = themeFiles.get(themeBlobMatch[1]!);
      return content === undefined
        ? respond(404, { message: "not found" })
        : respond(200, { encoding: "base64", content: toBase64(content) });
    }
    const themeManifestMatch = path.match(/^\/repos\/GakkiLov3\/colophon-themes\/contents\/themes\/(fuwari|sphere|cactus)\/\.site\.json$/);
    if (themeManifestMatch) {
      const selected =
        themeManifestMatch[1] === "fuwari"
          ? testManifest
          : themeManifestMatch[1] === "sphere"
            ? testSphereManifest
            : testCactusManifest;
      return respond(200, { type: "file", content: toBase64(JSON.stringify(selected)) });
    }

    if (path === "/user") {
      return respond(200, { login: "student", name: "Student", avatar_url: "" });
    }

    if (path === "/repos/student/student.github.io") {
      return respond(200, {
        name: "student.github.io",
        default_branch: "main",
        private: false,
        archived: true,
        html_url: "https://github.com/student/student.github.io",
        owner: { login: "student" },
      });
    }

    if (path === "/repos/student/legacy-site") {
      return respond(200, {
        name: "legacy-site",
        default_branch: "main",
        private: false,
        archived: true,
        html_url: "https://github.com/student/legacy-site",
        owner: { login: "student" },
      });
    }

    if (path === "/repos/student/my-site") {
      return respond(200, {
        name: "my-site",
        default_branch: "main",
        private: false,
        html_url: "https://github.com/student/my-site",
        owner: { login: "student" },
      });
    }

    const repoBase = "/repos/student/my-site/";
    if (path.startsWith(repoBase)) {
      const rest = path.slice(repoBase.length);

      if (rest === "actions/runs") {
        return respond(200, { workflow_runs: [...state.runs].reverse() });
      }
      const runMatch = rest.match(/^actions\/runs\/(\d+)$/);
      if (runMatch) {
        const run = state.runs.find((item) => item.id === Number(runMatch[1]));
        return run ? respond(200, run) : respond(404, { message: "no run" });
      }
      const jobsMatch = rest.match(/^actions\/runs\/(\d+)\/jobs$/);
      if (jobsMatch) {
        return respond(200, {
          jobs: [
            {
              name: "build",
              status: "completed",
              conclusion: "success",
              started_at: "2026-12-18T00:00:00Z",
              completed_at: "2026-12-18T00:01:00Z",
              steps: [
                { number: 1, name: "Checkout", status: "completed", conclusion: "success" },
                { number: 2, name: "Build site", status: "completed", conclusion: "success" },
              ],
            },
          ],
        });
      }

      const treeGet = rest.match(/^git\/trees\/([^/]+)$/);
      if (treeGet && method === "GET" && treeGet[1] === "main") {
        return respond(200, {
          truncated: false,
          tree: [...state.files.keys()].map((filePath, index) => ({
            path: filePath,
            type: "blob",
            sha: `file-sha-${index}`,
          })),
        });
      }
      if (rest === "git/ref/heads/main") {
        return respond(200, { object: { sha: state.head } });
      }
      const commitGet = rest.match(/^git\/commits\/([^/]+)$/);
      if (commitGet && method === "GET") {
        const sha = commitGet[1]!;
        const tree = commits.get(sha);
        return tree ? respond(200, { sha, tree: { sha: tree } }) : respond(404, { message: "no commit" });
      }

      if (rest === "git/blobs" && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}")) as { content?: string };
        blobSeq += 1;
        const sha = `blob${blobSeq}`;
        // 按原始字节存成 latin1 字符串，避免二进制图片被 UTF-8 解码破坏。
        blobs.set(sha, Buffer.from(String(body.content ?? "").replace(/\s+/g, ""), "base64").toString("latin1"));
        return respond(201, { sha });
      }
      if (rest === "git/trees" && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}")) as {
          tree?: { path: string; sha?: string | null; content?: string }[];
        };
        treeSeq += 1;
        const sha = `tree${treeSeq}`;
        trees.set(sha, body.tree ?? []);
        return respond(201, { sha });
      }
      if (rest === "git/commits" && method === "POST") {
        const body = JSON.parse(String(init?.body ?? "{}")) as { tree?: string; message?: string };
        commitSeq += 1;
        const sha = `commit${commitSeq}`;
        const treeSha = body.tree ?? "";
        commits.set(sha, treeSha);
        for (const entry of trees.get(treeSha) ?? []) {
          if (entry.sha === null) {
            state.files.delete(entry.path);
            binaryPaths.delete(entry.path);
          } else if (typeof entry.content === "string") {
            state.files.set(entry.path, entry.content);
            binaryPaths.delete(entry.path);
          } else {
            state.files.set(entry.path, blobs.get(entry.sha ?? "") ?? "");
            binaryPaths.add(entry.path);
          }
        }
        const runId = 100 + commitSeq;
        state.runs.push({
          id: runId,
          status: "completed",
          conclusion: "success",
          created_at: "2026-12-18T00:00:00Z",
          updated_at: "2026-12-18T00:01:00Z",
          html_url: `https://github.com/student/my-site/actions/runs/${runId}`,
          head_branch: "main",
          head_sha: sha,
        });
        return respond(201, { sha, tree: { sha: treeSha } });
      }
      if (rest === "git/refs/heads/main" && method === "PATCH") {
        const body = JSON.parse(String(init?.body ?? "{}")) as { sha?: string };
        if (body.sha) state.head = body.sha;
        return respond(200, {});
      }

      if (rest.startsWith("contents/")) {
        const filePath = rest.slice("contents/".length);
        if (state.files.has(filePath)) {
          const raw = state.files.get(filePath) ?? "";
          return respond(200, {
            type: "file",
            name: filePath.split("/").pop(),
            path: filePath,
            encoding: "base64",
            content: binaryPaths.has(filePath) ? Buffer.from(raw, "latin1").toString("base64") : toBase64(raw),
          });
        }
        const listing = dirListing(filePath);
        if (listing.length > 0) return respond(200, listing);
        if (filePath === "src/content/projects" || filePath === "src/content/notes") return respond(200, []);
        return respond(404, { message: "not found" });
      }
    }

    return respond(404, { message: "not found" });
  }) as typeof fetch;

  const gh = new GitHub({ token: "test-token", fetchImpl, userAgent: "Colophon-MCP-Test" });
  return { gh, state, calls };
}
