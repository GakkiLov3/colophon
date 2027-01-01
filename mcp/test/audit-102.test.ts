import { readFileSync } from "node:fs";
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { GitHub, type SiteManifest } from "@colophon/core";
import { makeGitHub, readStoredToken, shouldReportSiteCreated } from "../src/auth";
import { runCli } from "../src/cli";
import { loadConfig, SERVER_VERSION } from "../src/config";
import { AgentSession, publicIssue } from "../src/session";

const manifest: SiteManifest = {
  id: "fuwari",
  name: "Fuwari",
  build: { packageManager: "pnpm", node: "22", command: "pnpm build", output: "dist" },
  content: {
    posts: "src/content/posts",
    projects: "src/content/projects",
    notes: "src/content/notes",
    profile: "src/data/profile.json",
  },
  postFields: ["title", "published", "description", "tags", "cover"],
  capabilities: { provides: ["notes"] },
  languages: ["zh_CN", "en"],
};

const tempDirs: string[] = [];
afterEach(async () => {
  for (const dir of tempDirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

function makeStubGitHub(handler: (method: string, path: string, body: unknown) => { status?: number; body: unknown }): GitHub {
  return new GitHub({
    token: "test-token",
    maxRetries: 0,
    fetchImpl: (async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(String(input));
      const path = `${url.pathname}${url.search}`;
      const method = (init?.method ?? "GET").toUpperCase();
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
      const result = handler(method, path, body);
      return new Response(JSON.stringify(result.body), {
        status: result.status ?? 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch,
  });
}

describe("1.0.2 MCP audit regressions", () => {
  it("prunes deleted broken orphan translations so validate and publish succeed", async () => {
    const postMd = "---\ntitle: \"Main\"\npublished: 2026-12-30\ndescription: \"\"\ntags: []\ncover: \"\"\nlang: \"zh_CN\"\n---\n\nBody\n";
    const brokenOrphan = "---\ntitle: [\n---\nbroken\n";
    const gh = makeStubGitHub((method, path, body) => {
      if (path === "/user") return { body: { login: "alice", name: "Alice", avatar_url: "" } };
      if (path === "/repos/alice/demo") return { body: { default_branch: "main", archived: false } };
      if (path.startsWith("/repos/alice/demo/contents/.site.json")) {
        return { body: { type: "file", content: btoa(JSON.stringify(manifest)) } };
      }
      if (path === "/repos/alice/demo/git/ref/heads/main") return { body: { object: { sha: "head1" } } };
      if (path.startsWith("/repos/alice/demo/git/trees/head1")) {
        return {
          body: {
            tree: [
              { path: "src/content/posts/hello.md", type: "blob", sha: "b-post" },
              { path: "src/content/posts/hello.en.md", type: "blob", sha: "b-broken" },
              { path: "src/data/profile.json", type: "blob", sha: "b-prof" },
              { path: "src/data/site.json", type: "blob", sha: "b-opts" },
            ],
          },
        };
      }
      if (path === "/graphql") {
        const query = String((body as { query?: string } | undefined)?.query ?? "");
        if (query.includes("repositories(")) {
          return {
            body: {
              data: {
                viewer: {
                  login: "alice",
                  repositories: {
                    pageInfo: { hasNextPage: false, endCursor: null },
                    nodes: [
                      {
                        name: "demo",
                        owner: { login: "alice" },
                        defaultBranchRef: { name: "main" },
                        isArchived: false,
                        isPrivate: false,
                        manifest: { oid: "m1" },
                      },
                    ],
                  },
                },
              },
            },
          };
        }
        const vars = (body as { variables?: Record<string, string> } | undefined)?.variables ?? {};
        const bySha: Record<string, string> = {
          "b-post": postMd,
          "b-broken": brokenOrphan,
          "b-prof": JSON.stringify({ name: "Alice", tagline: "", avatar: "", bio: "", email: "", social: [] }),
          "b-opts": "{}",
        };
        const repository: Record<string, { text: string; isBinary: boolean }> = {};
        for (const [k, sha] of Object.entries(vars)) {
          if (k.startsWith("s") && sha in bySha) {
            repository[`b${k.slice(1)}`] = { text: bySha[sha]!, isBinary: false };
          }
        }
        return { body: { data: { repository } } };
      }
      if (path.includes("/actions/")) return { body: { workflow_runs: [], workflows: [] } };
      if (path === "/repos/alice/demo/git/commits/head1") return { body: { sha: "head1", tree: { sha: "t0" } } };
      if (method === "POST" && path === "/repos/alice/demo/git/trees") return { body: { sha: "t1" } };
      if (method === "POST" && path === "/repos/alice/demo/git/commits") return { body: { sha: "c1", tree: { sha: "t1" } } };
      if (method === "PATCH" && path === "/repos/alice/demo/git/refs/heads/main") return { body: {} };
      return { status: 404, body: {} };
    });

    const session = new AgentSession();
    await session.deleteContent(gh, { site: "alice/demo", kind: "post", slug: "hello" });
    const validation = await session.validate(gh, "alice/demo");
    expect(validation.ok).toBe(true);
    expect(validation.errors).toBe(0);
    const published = await session.publish(gh, "alice/demo");
    expect(published.commitSha).toBe("c1");
  });

  it("applies incoming primary fields before merging translations and does not leak empty pending on bad updateProfile", async () => {
    const gh = makeStubGitHub((_method, path, body) => {
      if (path === "/user") return { body: { login: "alice", name: "Alice", avatar_url: "" } };
      if (path === "/repos/alice/demo") return { body: { default_branch: "main", archived: false } };
      if (path.startsWith("/repos/alice/demo/contents/.site.json")) {
        return { body: { type: "file", content: btoa(JSON.stringify(manifest)) } };
      }
      if (path === "/repos/alice/demo/git/ref/heads/main") return { body: { object: { sha: "head1" } } };
      if (path.startsWith("/repos/alice/demo/git/trees/head1")) {
        return {
          body: {
            tree: [
              { path: "src/data/profile.json", type: "blob", sha: "b-prof" },
              { path: "src/data/site.json", type: "blob", sha: "b-opts" },
            ],
          },
        };
      }
      if (path === "/graphql") {
        const query = String((body as { query?: string } | undefined)?.query ?? "");
        if (query.includes("repositories(")) {
          return {
            body: {
              data: {
                viewer: {
                  login: "alice",
                  repositories: {
                    pageInfo: { hasNextPage: false, endCursor: null },
                    nodes: [
                      {
                        name: "demo",
                        owner: { login: "alice" },
                        defaultBranchRef: { name: "main" },
                        isArchived: false,
                        isPrivate: false,
                        manifest: { oid: "m1" },
                      },
                    ],
                  },
                },
              },
            },
          };
        }
        return {
          body: {
            data: {
              repository: {
                b0: { text: JSON.stringify({ name: "Alice", tagline: "", avatar: "", bio: "", email: "", social: [] }), isBinary: false },
                b1: { text: "{}", isBinary: false },
              },
            },
          },
        };
      }
      if (path.includes("/actions/")) return { body: { workflow_runs: [], workflows: [] } };
      return { status: 404, body: {} };
    });

    const session = new AgentSession();
    // Invalid scalar field type must reject before mutating pending session
    await expect(
      session.updateProfile(gh, { site: "alice/demo", name: 123 as unknown as string }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect((await session.previewChanges(gh)).total).toBe(0);

    // New post + partial translation in one call should inherit new primary body/description
    const staged = await session.upsertPost(gh, {
      site: "alice/demo",
      slug: "new-post",
      title: "中文标题",
      description: "中文摘要",
      body: "中文正文",
      lang: "zh_CN",
      translations: { en: { title: "English Title" } },
    });
    expect(staged.post.translations?.en).toMatchObject({
      title: "English Title",
      description: "中文摘要",
      body: "中文正文",
    });

    // Empty translation body is rejected at stage time
    await expect(
      session.upsertPost(gh, {
        site: "alice/demo",
        slug: "empty-tr",
        title: "中文",
        body: "正文",
        lang: "zh_CN",
        translations: { en: { title: "English", body: "   " } },
      }),
    ).rejects.toMatchObject({ code: "invalid_input" });
  });

  it("accepts comma-separated Device Flow scopes and rejects world-readable auth files", async () => {
    const dir = await mkdtemp(join(tmpdir(), "colophon-mcp-102-"));
    tempDirs.push(dir);
    const file = join(dir, "auth.json");
    await writeFile(file, JSON.stringify({ token: "gho_perm_test" }), { mode: 0o644 });
    await chmod(file, 0o644);
    expect(await readStoredToken(file)).toBeNull();

    const out: string[] = [];
    const err: string[] = [];
    const code = await runCli(["login"], {
      env: { COLOPHON_MCP_AUTH_FILE: file },
      stdout: (line) => out.push(line),
      stderr: (line) => err.push(line),
      sleep: async () => undefined,
      now: () => 0,
      fetchImpl: (async (url: string | URL | Request) => {
        const s = String(url);
        if (s.endsWith("/device/code")) {
          return new Response(
            JSON.stringify({ device_code: "d", user_code: "ABCD", verification_uri: "https://github.com/login/device", expires_in: 60, interval: 1 }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (s.endsWith("/access_token")) {
          return new Response(
            JSON.stringify({ access_token: "gho_multi_scope", scope: "public_repo,read:user", token_type: "bearer" }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(JSON.stringify({ login: "octo", name: "Octo" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }) as typeof fetch,
    });
    expect(code).toBe(0);
    expect(err).toEqual([]);
    expect((await readStoredToken(file))?.login).toBe("octo");
  });

  it("suppresses telemetry for self-hosted overrides/opt-out, validates repoRef, and redacts paths in publicIssue", () => {
    const fileGh = makeGitHub("file-token", fetch, "file");
    expect(shouldReportSiteCreated(fileGh, {})).toBe(true);
    expect(shouldReportSiteCreated(fileGh, { COLOPHON_CLIENT_ID: "custom-client" })).toBe(false);
    expect(shouldReportSiteCreated(fileGh, { COLOPHON_THEMES_REPO: "me/my-themes" })).toBe(false);
    expect(shouldReportSiteCreated(fileGh, { COLOPHON_SKELETON_REPO: "me/my-skeleton" })).toBe(false);
    expect(shouldReportSiteCreated(fileGh, { COLOPHON_NO_TELEMETRY: "1" })).toBe(false);

    const cfg = loadConfig({
      COLOPHON_THEMES_REPO: "evil/repo?foo=1",
      COLOPHON_SKELETON_REPO: "../bad",
    });
    expect(cfg.themes).toEqual({ owner: "GakkiLov3", repo: "colophon-themes" });
    expect(cfg.skeleton).toEqual({ owner: "GakkiLov3", repo: "colophon-template" });

    const sanitized = publicIssue({
      level: "error",
      path: "src/data/site.json",
      code: "broken_content",
      message: "src/data/site.json 不是合法 JSON",
    });
    expect(sanitized.message).not.toContain("src/data/site.json");
  });

  it("keeps MCP tool inventory and version in sync across server, package, sync script and docs", () => {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };
    expect(SERVER_VERSION).toBe(pkg.version);

    const serverSource = readFileSync(new URL("../src/server.ts", import.meta.url), "utf8");
    const toolNames = [...serverSource.matchAll(/server\.registerTool\(\s*"([a-z0-9_]+)"/g)].map((m) => m[1]!);
    expect(toolNames.length).toBe(18);

    const syncScript = readFileSync(new URL("../../scripts/sync-mcp-local.mjs", import.meta.url), "utf8");
    expect(syncScript).toContain(`const EXPECTED_TOOLS = ${toolNames.length};`);

    const mcpReadme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
    const mcpAgents = readFileSync(new URL("../AGENTS.md", import.meta.url), "utf8");
    for (const name of toolNames) {
      expect(mcpReadme, `mcp/README.md missing tool ${name}`).toContain(`\`${name}\``);
      expect(mcpAgents, `mcp/AGENTS.md missing tool ${name}`).toContain(`\`${name}\``);
    }
  });
});
