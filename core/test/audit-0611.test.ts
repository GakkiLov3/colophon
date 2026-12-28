import { describe, expect, it } from "vitest";
import { CoreError } from "../src/errors";
import { GitHub, toBase64 } from "../src/github";
import { getSiteStateGraphQL } from "../src/graphql-site";
import { normalizeDate } from "../src/content";
import { describeCommit } from "../src/history";
import { validateManifest, parseManifestValue } from "../src/validate";
import { validateOptions } from "../src/options";
import { commitChangesDetailed, publish, uploadImage } from "../src/publish";
import { applyTheme, createSite, getSite, updateOptions, THEME_SNAPSHOT_PATH } from "../src/site";
import { commitAgentChanges } from "../src/agent";
import { getLatestRun } from "../src/runs";
import { makeGitHub, manifest, site, stubFetch } from "./helpers";

const b64 = (value: string) => btoa(value);
const validProfile = JSON.stringify({ name: "Student", tagline: "", avatar: "", bio: "", email: "", social: [] });
const validPost =
  '---\ntitle: "Hello"\npublished: 2026-12-18\ndescription: ""\ntags: []\ncover: ""\n---\n\nBody\n';

const commitStub = (prefix = "/repos/student/student.github.io") =>
  (call: { method: string; path: string; body: unknown }) => {
    if (call.path === prefix) return { body: {} };
    if (call.path === `${prefix}/git/ref/heads/main`) return { body: { object: { sha: "head1" } } };
    if (call.path === `${prefix}/git/commits/head1`) return { body: { sha: "head1", tree: { sha: "t0" } } };
    if (call.path === `${prefix}/git/blobs`) return { body: { sha: "blob" } };
    if (call.path === `${prefix}/git/trees`) return { body: { sha: "t1" } };
    if (call.path === `${prefix}/git/commits`) return { body: { sha: "c1" } };
    if (call.path === `${prefix}/git/refs/heads/main`) return { body: {} };
    return { status: 404, body: { message: "not found" } };
  };

describe("large/unreadable content reads", () => {
  it("falls back to Git Blob when Contents API returns encoding:none", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/student/student.github.io/contents/src/data/site.json")) {
        return { body: { type: "file", encoding: "none", sha: "blob-options" } };
      }
      if (call.path === "/repos/student/student.github.io/git/blobs/blob-options") {
        return { body: { content: b64(JSON.stringify({ themeColorHue: 123 })), encoding: "base64" } };
      }
      return commitStub()(call);
    });
    await updateOptions(gh, site, { identity: { footer: "hello" } }, { expectedParentSha: "head1" });
    const tree = calls.find((call) => call.method === "POST" && call.path.endsWith("/git/trees"));
    const entries = (tree?.body as { tree: { path: string; content?: string }[] }).tree;
    const optionsEntry = entries.find((entry) => entry.path === "src/data/site.json");
    expect(JSON.parse(optionsEntry?.content ?? "{}")).toMatchObject({
      themeColorHue: 123,
      identity: { footer: "hello" },
    });
  });

  it("refuses to overwrite when the blob is not valid UTF-8", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/student/student.github.io/contents/src/data/site.json")) {
        return { body: { type: "file", encoding: "none", sha: "blob-bad" } };
      }
      if (call.path === "/repos/student/student.github.io/git/blobs/blob-bad") {
        return { body: { content: btoa("\xff\xfe"), encoding: "base64" } };
      }
      return commitStub()(call);
    });
    await expect(updateOptions(gh, site, { themeColorHue: 200 })).rejects.toMatchObject({ code: "unknown" });
    expect(calls.some((call) => call.method === "POST" && call.path.endsWith("/git/commits"))).toBe(false);
  });

  it("fails closed when branch HEAD cannot be read", async () => {
    const { fetchImpl } = stubFetch((call) => {
      if (call.path.startsWith("/repos/student/student.github.io/actions/runs")) return { body: { workflow_runs: [] } };
      if (call.path === "/repos/student/student.github.io/git/ref/heads/main") {
        return { status: 500, body: { message: "boom" } };
      }
      return { status: 404, body: {} };
    });
    const gh = new GitHub({ token: "t", fetchImpl, retryBaseMs: 0 });
    await expect(getSite(gh, site)).rejects.toMatchObject({ code: "unknown", status: 500 });
  });

  it("GraphQL null/binary blobs fall back to Git Blob and mark invalid UTF-8 broken", async () => {
    const api = "/repos/student/student.github.io";
    const bigPost = validPost.replace("Body", "B".repeat(1_100_000));
    const { gh } = makeGitHub((call) => {
      if (call.path === `${api}/git/ref/heads/main`) return { body: { object: { sha: "head1" } } };
      if (call.path === `${api}/git/trees/head1?recursive=1`) {
        return {
          body: {
            tree: [
              { path: "src/content/posts/big.md", type: "blob", sha: "sha-big" },
              { path: "src/content/posts/bin.md", type: "blob", sha: "sha-bin" },
              { path: "src/data/profile.json", type: "blob", sha: "sha-profile" },
            ],
          },
        };
      }
      if (call.path === "/graphql") {
        return {
          body: {
            data: {
              repository: {
                b0: { text: null, isBinary: false },
                b1: { text: null, isBinary: true },
                b2: { text: validProfile, isBinary: false },
              },
            },
          },
        };
      }
      if (call.path === `${api}/git/blobs/sha-big`) return { body: { content: toBase64(bigPost), encoding: "base64" } };
      if (call.path === `${api}/git/blobs/sha-bin`) return { body: { content: btoa("\xff\xfe"), encoding: "base64" } };
      return { status: 404, body: {} };
    });
    const state = await getSiteStateGraphQL(gh, site, null, "head1");
    expect(state?.posts.map((post) => post.slug)).toEqual(["big"]);
    expect(state?.broken?.some((item) => item.path === "src/content/posts/bin.md")).toBe(true);
    expect(state?.headSha).toBe("head1");
  });
});

describe("commit and transport hardening", () => {
  it("treats a PATCH network failure as success when the ref already points at the new commit", async () => {
    const api = "/repos/student/student.github.io";
    let patched = false;
    const gh = new GitHub({
      token: "t",
      retryBaseMs: 0,
      fetchImpl: (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input));
        const method = init?.method ?? "GET";
        const path = url.pathname + url.search;
        if (path === api) return new Response("{}", { status: 200 });
        if (method === "GET" && path === `${api}/git/ref/heads/main`) {
          return new Response(JSON.stringify({ object: { sha: patched ? "new-commit" : "parent" } }), { status: 200 });
        }
        if (method === "GET" && path === `${api}/git/commits/parent`) {
          return new Response(JSON.stringify({ sha: "parent", tree: { sha: "t0" } }), { status: 200 });
        }
        if (method === "POST" && path === `${api}/git/trees`) return new Response('{"sha":"t1"}', { status: 200 });
        if (method === "POST" && path === `${api}/git/commits`) return new Response('{"sha":"new-commit"}', { status: 200 });
        if (method === "PATCH" && path === `${api}/git/refs/heads/main`) {
          patched = true;
          throw new Error("connection reset");
        }
        return new Response("{}", { status: 404 });
      }) as typeof fetch,
    });
    const result = await commitChangesDetailed(
      gh,
      site,
      [{ path: "src/content/posts/a.md", content: "x" }],
      "msg",
      { expectedParentSha: "parent" },
    );
    expect(result).toEqual({ commitSha: "new-commit", previousSha: "parent", files: 1 });
  });

  it("returns commit_conflict when PATCH was ambiguous and ref advanced elsewhere", async () => {
    const api = "/repos/student/student.github.io";
    let refCalls = 0;
    const gh = new GitHub({
      token: "t",
      retryBaseMs: 0,
      fetchImpl: (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input));
        const method = init?.method ?? "GET";
        const path = url.pathname + url.search;
        if (path === api) return new Response("{}", { status: 200 });
        if (method === "GET" && path === `${api}/git/ref/heads/main`) {
          refCalls += 1;
          return new Response(JSON.stringify({ object: { sha: refCalls === 1 ? "parent" : "other" } }), { status: 200 });
        }
        if (method === "GET" && path === `${api}/git/commits/parent`) {
          return new Response(JSON.stringify({ sha: "parent", tree: { sha: "t0" } }), { status: 200 });
        }
        if (method === "POST" && path === `${api}/git/trees`) return new Response('{"sha":"t1"}', { status: 200 });
        if (method === "POST" && path === `${api}/git/commits`) return new Response('{"sha":"new-commit"}', { status: 200 });
        if (method === "PATCH" && path === `${api}/git/refs/heads/main`) throw new Error("reset");
        return new Response("{}", { status: 404 });
      }) as typeof fetch,
    });
    await expect(
      commitChangesDetailed(gh, site, [{ path: "src/content/posts/a.md", content: "x" }], "msg", {
        expectedParentSha: "parent",
      }),
    ).rejects.toMatchObject({ code: "commit_conflict" });
  });

  it("rejects unsafe paths before any network request", async () => {
    const { gh, calls } = makeGitHub(() => ({ status: 500 }));
    await expect(
      publish(gh, site, [{ path: "src/data/profile.json/evil", content: "x" }]),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      commitChangesDetailed(gh, site, [{ path: "src/pages/../x.astro", content: "x" }], "msg"),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      commitChangesDetailed(gh, site, [{ path: "src/\u0000x.astro", content: "x" }], "msg"),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(calls).toHaveLength(0);
  });

  it("throws controlled errors for non-JSON 2xx and retries idempotent 429", async () => {
    let calls = 0;
    const gh = new GitHub({
      token: "t",
      retryBaseMs: 0,
      fetchImpl: (async () => {
        calls += 1;
        if (calls === 1) {
          return new Response("ok", { status: 200, headers: { "content-type": "text/html" } });
        }
        if (calls === 2) {
          return new Response('{"message":"slow down"}', { status: 429, headers: { "retry-after": "0" } });
        }
        return new Response('{"ok":true}', { status: 200 });
      }) as typeof fetch,
    });
    await expect(gh.request("GET", "/user")).rejects.toMatchObject({ code: "unknown" });
    calls = 1;
    await expect(gh.request("GET", "/user")).resolves.toEqual({ ok: true });
  });

  it("ignores onCommitted callback failures after a successful upload", async () => {
    const { gh } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/student/student.github.io/git/trees/")) return { body: { tree: [] } };
      return commitStub()(call);
    });
    const png = btoa("\x89PNG\r\n\x1a\nDATA");
    const result = await uploadImage(gh, site, {
      name: "a.png",
      base64: png,
      date: "2026-12-18",
      onCommitted: () => {
        throw new Error("ui callback failed");
      },
    });
    expect(result).toBe("/uploads/a-2026-12-18.png");
  });
});

describe("manifest/path/theme safety", () => {
  it("rejects malformed options/routes/build with invalid_manifest instead of TypeError", () => {
    const cases = [
      { ...manifest, options: [{}] },
      { ...manifest, options: [{ key: "x", label: "X", type: "select", default: "a", choices: "a" }] },
      { ...manifest, routes: [null] },
      { ...manifest, build: { ...manifest.build, packageManager: "yarn" } },
      { ...manifest, build: { ...manifest.build, output: "../dist" } },
      { ...manifest, content: { ...manifest.content, profile: "src/data/site.json" } },
      { ...manifest, content: { ...manifest.content, profile: ".github/workflows/deploy.yml" } },
      { ...manifest, content: { ...manifest.content, profile: "AGENTS.md" } },
      { ...manifest, content: { ...manifest.content, profile: ".site.json" } },
      { ...manifest, content: { ...manifest.content, profile: "src/pages/index.astro" } },
      { ...manifest, content: { ...manifest.content, posts: ".github/workflows" } },
    ];
    for (const bad of cases) {
      expect(() => parseManifestValue(bad)).toThrowError(CoreError);
      expect(() => parseManifestValue(bad)).toThrowError(expect.objectContaining({ code: "invalid_manifest" }));
      expect(() => validateManifest(bad)).not.toThrow();
      expect(() => validateOptions({}, bad as never)).not.toThrow();
    }
  });

  it("normalizes naive datetimes by their literal date regardless of TZ", () => {
    const oldTz = process.env.TZ;
    try {
      process.env.TZ = "Asia/Shanghai";
      expect(normalizeDate("2024-03-18T00:00:00")).toBe("2024-03-18");
      expect(normalizeDate("2024-03-19T00:00:00+08:00")).toBe("2024-03-18");
      expect(normalizeDate("2024-03-18T00:00:00Z")).toBe("2024-03-18");
      process.env.TZ = "America/Los_Angeles";
      expect(normalizeDate("2024-03-18T23:59:00")).toBe("2024-03-18");
    } finally {
      if (oldTz === undefined) delete process.env.TZ;
      else process.env.TZ = oldTz;
    }
  });

  it("rejects agent content that bypasses validation and tampered manifests", async () => {
    const { gh, calls } = makeGitHub(() => ({ status: 500 }));
    await expect(
      commitAgentChanges(gh, { ...site, manifest: { ...manifest, content: { ...manifest.content, profile: "src/data/site.json" } } }, [
        { path: "src/data/site.json", content: "{}" },
      ]),
    ).rejects.toMatchObject({ code: "invalid_manifest" });
    await expect(
      commitAgentChanges(gh, site, [{ path: "src/content/posts/a.md", content: '---\ntitle: "A"\npublished: 2026-12-18\n---\n' }]),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      commitAgentChanges(gh, site, [{ path: "src/data/profile.json", content: JSON.stringify({ name: "" }) }]),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      commitAgentChanges(gh, site, [{ path: "src/data/site.json", content: JSON.stringify({ token: "x" }) }]),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(calls).toHaveLength(0);
  });

  it("classifies generate 422 responses instead of always repo_exists", async () => {
    const themes = { themes: [{ id: "fuwari", name: "Fuwari", dir: "themes/fuwari" }] };
    const themeTree = {
      tree: [
        { path: "themes/fuwari/.site.json", type: "blob", sha: "ts" },
        { path: "themes/fuwari/page.astro", type: "blob", sha: "tp" },
        { path: "themes/fuwari/README.md", type: "blob", sha: "tr" },
        { path: "themes/fuwari/LICENSE", type: "blob", sha: "tl" },
      ],
    };
    const make = (generateMessage: string) =>
      makeGitHub((call) => {
        if (call.path === "/user") return { body: { login: "student", name: "S", avatar_url: "" } };
        if (call.path === "/repos/student/student.github.io") return { status: 404, body: { message: "not found" } };
        if (call.path.startsWith("/repos/themes/themes/contents/themes.json")) {
          return { body: { content: b64(JSON.stringify(themes)), type: "file" } };
        }
        if (call.path.startsWith("/repos/themes/themes/git/trees/main")) return { body: themeTree };
        if (call.path === "/graphql") {
          return {
            body: {
              data: {
                repository: {
                  b0: { text: JSON.stringify(manifest), isBinary: false },
                  b1: { text: "export default {}", isBinary: false },
                  b2: { text: "# Theme README", isBinary: false },
                  b3: { text: "MIT", isBinary: false },
                },
              },
            },
          };
        }
        if (call.path === "/repos/skeleton/template/generate") {
          return { status: 422, body: { message: generateMessage } };
        }
        return { status: 404, body: {} };
      });

    await expect(
      createSite(make("Repository creation failed: name already exists on this account").gh, {
        skeleton: { owner: "skeleton", repo: "template" },
        themes: { owner: "themes", repo: "themes" },
        themeId: "fuwari",
        repoName: "student.github.io",
      }),
    ).rejects.toMatchObject({ code: "repo_exists" });
    await expect(
      createSite(make("The repository is not a template repository").gh, {
        skeleton: { owner: "skeleton", repo: "template" },
        themes: { owner: "themes", repo: "themes" },
        themeId: "fuwari",
        repoName: "student.github.io",
      }),
    ).rejects.toMatchObject({ code: "template_unavailable" });
    await expect(
      createSite(make("Validation Failed").gh, {
        skeleton: { owner: "skeleton", repo: "template" },
        themes: { owner: "themes", repo: "themes" },
        themeId: "fuwari",
        repoName: "student.github.io",
      }),
    ).rejects.toMatchObject({ code: "invalid_input" });
  });

  it("switches themes without deleting skeleton scripts/workflows or overwriting README, using snapshot cleanup", async () => {
    const api = "/repos/student/student.github.io";
    const themes = {
      themes: [
        { id: "old", name: "Old", dir: "themes/old" },
        { id: "new", name: "New", dir: "themes/new" },
      ],
    };
    const existingTree = {
      tree: [
        { path: "scripts/colophon-base.mjs", type: "blob", sha: "s-script" },
        { path: ".github/workflows/deploy.yml", type: "blob", sha: "s-wf" },
        { path: "README.md", type: "blob", sha: "s-readme" },
        { path: "src/data/profile.json", type: "blob", sha: "s-profile" },
        { path: "src/data/site.json", type: "blob", sha: "s-options" },
        { path: "old.astro", type: "blob", sha: "s-old" },
        { path: THEME_SNAPSHOT_PATH, type: "blob", sha: "s-snap" },
      ],
    };
    const themeTree = {
      tree: [
        { path: "themes/new/.site.json", type: "blob", sha: "t-site" },
        { path: "themes/new/page.astro", type: "blob", sha: "t-page" },
        { path: "themes/new/README.md", type: "blob", sha: "t-readme" },
        { path: "themes/old/old.astro", type: "blob", sha: "t-old" },
      ],
    };
    const snapshot = JSON.stringify({ version: 1, themeId: "old", files: ["old.astro", "scripts/colophon-base.mjs", "README.md"] });
    let capturedTree: { path: string; content?: string; sha?: string | null }[] = [];
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === api) return { body: {} };
      if (call.path === `${api}/git/ref/heads/main`) return { body: { object: { sha: "head1" } } };
      if (call.path === `${api}/git/commits/head1`) return { body: { sha: "head1", tree: { sha: "t0" } } };
      if (call.path === `${api}/git/trees/head1?recursive=1`) return { body: existingTree };
      if (call.path === `${api}/git/trees` && call.method === "POST") {
        capturedTree = (call.body as { tree: { path: string; content?: string; sha?: string | null }[] }).tree;
        return { body: { sha: "t1" } };
      }
      if (call.path === `${api}/git/commits`) return { body: { sha: "c1" } };
      if (call.path === `${api}/git/refs/heads/main`) return { body: {} };
      if (call.path.startsWith(`${api}/contents/.site.json`)) {
        return { body: { content: b64(JSON.stringify({ ...manifest, id: "new", name: "New" })), type: "file", encoding: "base64" } };
      }
      if (call.path.startsWith(`${api}/contents/src/data/profile.json`)) {
        return { body: { content: b64(validProfile), type: "file", encoding: "base64" } };
      }
      if (call.path.startsWith(`${api}/contents/src/data/site.json`)) {
        return { body: { content: b64("{}"), type: "file", encoding: "base64" } };
      }
      if (call.path.startsWith(`${api}/contents/AGENTS.md`)) return { status: 404, body: { message: "not found" } };
      if (call.path.startsWith(`${api}/contents/${THEME_SNAPSHOT_PATH}`)) {
        return { body: { content: b64(snapshot), type: "file", encoding: "base64" } };
      }
      if (call.path.startsWith("/repos/themes/themes/contents/themes.json")) {
        return { body: { content: b64(JSON.stringify(themes)), type: "file" } };
      }
      if (call.path === "/repos/themes/themes/git/trees/main?recursive=1") return { body: themeTree };
      if (call.path === "/graphql") {
        const vars = (call.body as { variables?: Record<string, string> }).variables ?? {};
        const texts: Record<string, string> = {
          "s-profile": validProfile,
          "s-options": "{}",
          "t-site": JSON.stringify({ ...manifest, id: "new", name: "New" }),
          "t-page": "export default {}",
          "t-readme": "# Theme README",
        };
        const repository: Record<string, { text: string; isBinary: boolean }> = {};
        for (const [key, sha] of Object.entries(vars)) {
          if (!key.startsWith("s")) continue;
          repository[`b${key.slice(1)}`] = { text: texts[sha] ?? "", isBinary: false };
        }
        return { body: { data: { repository } } };
      }
      return { status: 404, body: { message: "not found" } };
    });

    const oldSite = { ...site, manifest: { ...manifest, id: "old", name: "Old" } };
    await applyTheme(
      gh,
      oldSite,
      { themes: { owner: "themes", repo: "themes" }, themeId: "new" },
      { expectedParentSha: "head1" },
    );

    const paths = capturedTree.map((entry) => entry.path);
    expect(capturedTree.find((entry) => entry.path === "old.astro")).toMatchObject({ sha: null });
    expect(paths).not.toContain("scripts/colophon-base.mjs");
    expect(paths).not.toContain(".github/workflows/deploy.yml");
    expect(paths).not.toContain("README.md");
    expect(paths).not.toContain("LICENSE");
    const snapEntry = capturedTree.find((entry) => entry.path === THEME_SNAPSHOT_PATH);
    expect(JSON.parse(snapEntry?.content ?? "{}")).toMatchObject({ themeId: "new" });
    expect(calls.some((call) => call.path.includes("/git/refs/heads/main") && call.method === "PATCH")).toBe(true);
  });

  it("parses agent commit file counts in history", () => {
    expect(describeCommit("colophon: agent update posts, profile (2 files)")).toEqual({ kind: "publish", files: 2 });
  });

  it("invalidates cached workflow id and retries once when runs endpoint returns 404", async () => {
    let workflowCalls = 0;
    let runCalls = 0;
    const { gh } = makeGitHub((call) => {
      if (/\/repos\/student\/wf-test\/actions\/workflows(\?|$)/.test(call.path)) {
        workflowCalls += 1;
        return { body: { workflows: [{ id: workflowCalls === 1 ? 42 : 43, name: "Deploy to GitHub Pages", path: ".github/workflows/deploy.yml" }] } };
      }
      if (call.path.includes("/actions/workflows/42/runs")) {
        runCalls += 1;
        return { status: 404, body: { message: "Not Found" } };
      }
      if (call.path.includes("/actions/workflows/43/runs")) {
        runCalls += 1;
        return {
          body: {
            workflow_runs: [
              {
                id: 9,
                status: "completed",
                conclusion: "success",
                created_at: "2026-12-19T00:00:00Z",
                updated_at: "2026-12-19T00:01:00Z",
                html_url: "https://github.com/student/student.github.io/actions/runs/9",
                head_branch: "main",
                head_sha: "abc123",
                path: ".github/workflows/deploy.yml",
                name: "Deploy to GitHub Pages",
              },
            ],
          },
        };
      }
      return { status: 404, body: { message: "Not Found" } };
    });
    const run = await getLatestRun(gh, "student", "wf-test", "main");
    expect(run).toMatchObject({ id: 9, status: "completed", conclusion: "success" });
    expect(workflowCalls).toBe(2);
    expect(runCalls).toBe(2);
  });
});
