import { describe, expect, it } from "vitest";
import { GitHub } from "../src/github";
import { listSites } from "../src/site";
import { manifest, site, makeGitHub } from "./helpers";
import { pruneOptionsForManifest, validateOptions } from "../src/options";
import { parseManifestValue, validateManifest } from "../src/validate";
import { splitFrontmatter } from "../src/content";
import { getRunForCommit, waitForCommitRun } from "../src/runs";
import { commitChanges } from "../src/publish";

const jsonHeaders = { "content-type": "application/json" };

describe("GitHub transport hardening", () => {
  it("maps stalled requests to a controlled network error using the configured timeout", async () => {
    const fetchImpl = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      return await new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    }) as typeof fetch;
    const gh = new GitHub({ token: "t", timeoutMs: 10, fetchImpl });
    await expect(gh.request("GET", "/user")).rejects.toMatchObject({ code: "network" });
  });

  it("maps response body read failures to network instead of leaking raw errors", async () => {
    const fetchImpl = (async () =>
      ({
        ok: true,
        status: 200,
        headers: new Headers(jsonHeaders),
        text: async () => {
          throw new Error("connection reset");
        },
      }) as unknown as Response) as typeof fetch;
    const gh = new GitHub({ token: "t", fetchImpl });
    await expect(gh.request("GET", "/user")).rejects.toMatchObject({ code: "network" });
  });

  it("recognizes 429 and secondary-rate-limit 403/Retry-After responses", async () => {
    for (const response of [
      new Response(JSON.stringify({ message: "Too many requests" }), { status: 429, headers: jsonHeaders }),
      new Response(JSON.stringify({ message: "You have exceeded a secondary rate limit" }), {
        status: 403,
        headers: { ...jsonHeaders, "retry-after": "60" },
      }),
      new Response(JSON.stringify({ message: "API rate limit exceeded" }), {
        status: 403,
        headers: { ...jsonHeaders, "x-ratelimit-remaining": "0" },
      }),
    ]) {
      const gh = new GitHub({
        token: "t",
        fetchImpl: (async () => response.clone()) as typeof fetch,
      });
      await expect(gh.request("GET", "/user")).rejects.toMatchObject({ code: "rate_limited" });
    }
  });

  it("maps archived repository write rejection to repo_archived", async () => {
    const gh = new GitHub({
      token: "t",
      fetchImpl: (async () =>
        new Response(JSON.stringify({ message: "Repository was archived so is read-only." }), {
          status: 403,
          headers: jsonHeaders,
        })) as typeof fetch,
    });
    await expect(gh.request("PATCH", "/repos/o/r/git/refs/heads/main", { sha: "x" })).rejects.toMatchObject({
      code: "repo_archived",
    });
  });
});

describe("pagination and archived write boundary", () => {
  it("lists sites past the old 10-page cap until hasNextPage is false", async () => {
    const totalPages = 12;
    const { gh, calls } = makeGitHub((call) => {
      if (call.path !== "/graphql") return { status: 404, body: {} };
      const vars = (call.body as { variables: { cursor: string | null } }).variables;
      const page = vars.cursor ? Number(vars.cursor.replace("p-", "")) : 1;
      return {
        body: {
          data: {
            viewer: {
              login: "student",
              repositories: {
                nodes: [{ name: `site-${page}`, description: null, updatedAt: "2026-12-18T00:00:00Z", isArchived: false, manifest: { oid: "x" } }],
                pageInfo: { hasNextPage: page < totalPages, endCursor: page < totalPages ? `p-${page + 1}` : null },
              },
            },
          },
        },
      };
    });
    const sites = await listSites(gh);
    expect(sites).toHaveLength(totalPages);
    expect(calls).toHaveLength(totalPages);
    expect(sites.at(-1)?.repo).toBe("site-12");
  });

  it("refuses to commit to a repo archived mid-session before sending any blob/tree/ref writes", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === "/repos/student/student.github.io") {
        return { body: { archived: true, name: "student.github.io", default_branch: "main", private: false, html_url: "", owner: { login: "student" } } };
      }
      return { status: 500, body: {} };
    });
    await expect(
      commitChanges(gh, site, [{ path: "src/content/posts/a.md", content: "a" }], "msg"),
    ).rejects.toMatchObject({ code: "repo_archived" });
    expect(calls.some((call) => call.method === "POST" || call.method === "PATCH")).toBe(false);
  });
});

describe("frontmatter and manifest path validation", () => {
  it("parses empty frontmatter and does not accept closing delimiter prefixes like ---foo", () => {
    expect(splitFrontmatter("---\n---\nhello")).toEqual({ data: {}, body: "hello" });
    expect(splitFrontmatter("---\r\n---\r\nbody")).toEqual({ data: {}, body: "body" });
    expect(splitFrontmatter("---\n---foo\nhello").body).toContain("---foo");
  });

  it("rejects absolute, traversal, backslash and colon content directories in manifests", () => {
    for (const bad of ["../outside", "/src/content/posts", "src/../posts", "src\\posts", "src/content/posts/../../x", "C:posts"]) {
      const candidate = { ...manifest, content: { ...manifest.content, posts: bad } };
      expect(validateManifest(candidate).some((issue) => issue.level === "error")).toBe(true);
    }
    expect(() =>
      parseManifestValue({ ...manifest, content: { ...manifest.content, posts: "../outside" } }),
    ).toThrow();
    expect(parseManifestValue(manifest).content.posts).toBe("src/content/posts");
  });
});

describe("theme option migration", () => {
  it("drops options unknown to the target theme while keeping site-level and hidden builtin values", () => {
    const target = { ...manifest, options: [{ key: "themeColorHue", label: "hue", type: "number" as const, default: 200 }] };
    const pruned = pruneOptionsForManifest(
      { accentColor: "#fff", themeColorHue: 300, postsPerPage: 8, lang: "zh_CN", identity: { footer: "©" }, banner: { src: "/uploads/a.jpg", position: "center" } },
      target,
    );
    expect(pruned).toMatchObject({ themeColorHue: 300, postsPerPage: 8, lang: "zh_CN", identity: { footer: "©" } });
    expect(pruned).not.toHaveProperty("accentColor");
    expect(pruned.banner).toEqual({ src: "/uploads/a.jpg", position: "center" });
    expect(validateOptions(pruned, target)).toEqual([]);
  });
});

describe("deploy workflow scoping and transient polling", () => {
  const makeRun = (sha: string, id: number) => ({
    id,
    status: "completed",
    conclusion: "success",
    created_at: "2026-12-18T00:00:00Z",
    updated_at: "2026-12-18T00:01:00Z",
    html_url: "https://github.com/o/r/actions/runs/1",
    head_branch: "main",
    head_sha: sha,
  });

  it("selects the deploy workflow by path and paginates runs for the commit", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/o/r/actions/workflows?")) {
        return { body: { workflows: [{ id: 7, name: "CI", path: ".github/workflows/ci.yml" }, { id: 9, name: "Deploy", path: ".github/workflows/deploy.yml" }] } };
      }
      if (call.path.startsWith("/repos/o/r/actions/workflows/9/runs?")) {
        if (call.path.includes("page=1")) return { body: { workflow_runs: Array.from({ length: 50 }, (_, i) => makeRun(`other-${i}`, 100 + i)) } };
        return { body: { workflow_runs: [makeRun("target-sha", 999)] } };
      }
      return { status: 404, body: {} };
    });
    const matched = await getRunForCommit(gh, "o", "r", "target-sha");
    expect(matched?.id).toBe(999);
    expect(calls.some((call) => call.path.includes("/actions/workflows/9/runs?") && call.path.includes("page=2"))).toBe(true);
    expect(calls.some((call) => /actions\/workflows\/7\//.test(call.path))).toBe(false);
  });


  it("matches deployment workflows by path or name when workflow listing fails", async () => {
    const makeRaw = (sha: string, id: number, path: string, name: string) => ({
      ...makeRun(sha, id),
      path,
      name,
    });
    const { gh } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/p1/r1/actions/workflows?")) return { status: 404, body: {} };
      if (call.path.startsWith("/repos/p1/r1/actions/runs?")) {
        if (call.path.includes("page=1")) {
          return {
            body: {
              workflow_runs: [
                makeRaw("other-ci", 1, ".github/workflows/ci.yml", "CI"),
                makeRaw("pages-target", 2, ".github/workflows/pages.yml", "Deploy to GitHub Pages"),
                ...Array.from({ length: 48 }, (_, i) => makeRaw(`ci-${i}`, 10 + i, ".github/workflows/ci.yml", "CI")),
              ],
            },
          };
        }
        return { body: { workflow_runs: [] } };
      }
      return { status: 404, body: {} };
    });
    const matched = await getRunForCommit(gh, "p1", "r1", "pages-target");
    expect(matched?.id).toBe(2);
  });

  it("keeps paging after deploy filtering leaves fewer than perPage items on a page", async () => {
    const makeRaw = (sha: string, id: number, path: string, name: string) => ({
      ...makeRun(sha, id),
      path,
      name,
    });
    const { gh, calls } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/p2/r2/actions/workflows?")) return { status: 404, body: {} };
      if (call.path.startsWith("/repos/p2/r2/actions/runs?")) {
        if (call.path.includes("page=1")) {
          return {
            body: {
              workflow_runs: Array.from({ length: 50 }, (_, i) => makeRaw(`ci-${i}`, 100 + i, ".github/workflows/ci.yml", "CI")),
            },
          };
        }
        return {
          body: {
            workflow_runs: [makeRaw("late-target", 999, ".github/workflows/deploy.yml", "Deploy")],
          },
        };
      }
      return { status: 404, body: {} };
    });
    const matched = await getRunForCommit(gh, "p2", "r2", "late-target");
    expect(matched?.id).toBe(999);
    expect(calls.some((call) => call.path.includes("/repos/p2/r2/actions/runs?") && call.path.includes("page=2"))).toBe(true);
  });

  it("tolerates transient run lookup errors and keeps polling until complete", async () => {
    let runsCalls = 0;
    let runCalls = 0;
    const { gh } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/o2/r2/actions/workflows?")) return { status: 404, body: {} };
      if (call.path.includes("/repos/o2/r2/actions/runs?")) {
        runsCalls += 1;
        if (runsCalls < 3) return { status: 500, body: { message: "boom" } };
        return { body: { workflow_runs: [makeRun("sha-1", 42)].map((run) => ({ ...run, status: "in_progress", conclusion: null })) } };
      }
      if (call.path === "/repos/o2/r2/actions/runs/42") {
        runCalls += 1;
        if (runCalls === 1) return { status: 500, body: { message: "temporary" } };
        return { body: makeRun("sha-1", 42) };
      }
      return { status: 404, body: {} };
    });
    const result = await waitForCommitRun(gh, { owner: "o2", repo: "r2", commitSha: "sha-1", intervalMs: 1, timeoutMs: 1000 });
    expect(result.timedOut).toBe(false);
    expect(result.run.conclusion).toBe("success");
    expect(runsCalls).toBeGreaterThanOrEqual(3);
    expect(runCalls).toBeGreaterThanOrEqual(2);
  });
});
