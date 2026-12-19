import { describe, expect, it } from "vitest";
import { getSiteStateGraphQL, loadSiteState } from "../src/graphql-site";
import { makeGitHub, manifest } from "./helpers";

const postText = "---\ntitle: Hello\npublished: 2026-01-02\ndescription: \"\"\ntags: []\ncover: \"\"\n---\n\nBody\n";

function server() {
  return (call: { method: string; path: string; body: unknown }) => {
    if (call.path === "/graphql") {
      return {
        body: {
          data: {
            viewer: { login: "student", name: "Student", avatarUrl: "https://avatar" },
            repository: {
              defaultBranchRef: { name: "main", target: { oid: "head-abc" } },
              manifest: { text: JSON.stringify(manifest) },
              profile: { text: JSON.stringify({ name: "Student", tagline: "", avatar: "", bio: "", email: "", social: [] }) },
              options: { text: JSON.stringify({ themeColorHue: 345 }) },
              postsCanonical: { entries: [{ name: "hello.md", object: { text: postText } }] },
              postsBlog: { entries: [] },
              projects: { entries: [] },
            },
          },
        },
      };
    }
    if (call.path.startsWith("/repos/student/student.github.io/actions/runs")) {
      return { body: { workflow_runs: [] } };
    }
    return { status: 404, body: { message: "not found" } };
  };
}

describe("loadSiteState", () => {
  it("gets the user, site and all content in one GraphQL request", async () => {
    const { gh, calls } = makeGitHub(server());
    const loaded = await loadSiteState(gh, "student", "student.github.io");

    expect(loaded?.user.login).toBe("student");
    expect(loaded?.site.manifest.name).toBe("Fuwari");
    expect(loaded?.state.posts.map((post) => post.slug)).toEqual(["hello"]);
    expect(loaded?.state.options).toEqual({ themeColorHue: 345 });
    expect(loaded?.state.headSha).toBe("head-abc");

    const graphqlCalls = calls.filter((call) => call.path === "/graphql");
    expect(graphqlCalls).toHaveLength(1);
    expect(calls.filter((call) => call.path.includes("/contents/"))).toHaveLength(0);
  });

  it("returns null for archived repositories so boot falls back to the guarded REST path", async () => {
    const { gh } = makeGitHub((call) => {
      if (call.path === "/graphql") {
        return {
          body: {
            data: {
              viewer: { login: "student", name: "Student", avatarUrl: "" },
              repository: { isArchived: true, manifest: { text: JSON.stringify(manifest) } },
            },
          },
        };
      }
      return { status: 404, body: {} };
    });
    expect(await loadSiteState(gh, "student", "legacy")).toBeNull();
  });

  it("returns null when the repo is not a Colophon site", async () => {
    const { gh } = makeGitHub((call) => {
      if (call.path === "/graphql") {
        return { body: { data: { viewer: { login: "s", name: null, avatarUrl: "" }, repository: { manifest: null } } } };
      }
      return { status: 404, body: {} };
    });
    expect(await loadSiteState(gh, "student", "other")).toBeNull();
  });

  it("reads postsBlog when legacy manifest has trailing slash on src/content/blog/", async () => {
    const legacyManifest = {
      ...manifest,
      content: { posts: "src/content/blog/", projects: "src/content/projects/", profile: "src/data/profile.json" },
    };
    const { gh } = makeGitHub((call) => {
      if (call.path === "/graphql") {
        return {
          body: {
            data: {
              viewer: { login: "student", name: "Student", avatarUrl: "" },
              repository: {
                defaultBranchRef: { name: "main", target: { oid: "head1" } },
                manifest: { text: JSON.stringify(legacyManifest) },
                profile: { text: "{}" },
                options: { text: "{}" },
                postsCanonical: { entries: [] },
                postsBlog: { entries: [{ name: "legacy.md", object: { text: postText } }] },
                projects: { entries: [] },
              },
            },
          },
        };
      }
      if (call.path.startsWith("/repos/student/student.github.io/actions/runs")) {
        return { body: { workflow_runs: [] } };
      }
      return { status: 404, body: {} };
    });

    const loaded = await loadSiteState(gh, "student", "student.github.io");
    expect(loaded?.state.posts.map((p) => p.slug)).toEqual(["legacy"]);
  });

  it("returns null on non-standard content directories so caller falls back to REST", async () => {
    const customManifest = {
      ...manifest,
      content: { posts: "content/articles", projects: "src/content/projects", profile: "src/data/profile.json" },
    };
    const { gh } = makeGitHub((call) => {
      if (call.path === "/graphql") {
        return {
          body: {
            data: {
              viewer: { login: "student", name: "Student", avatarUrl: "" },
              repository: {
                defaultBranchRef: { name: "main" },
                manifest: { text: JSON.stringify(customManifest) },
                profile: { text: "{}" },
                options: { text: "{}" },
                postsCanonical: { entries: [] },
                postsBlog: { entries: [] },
                projects: { entries: [] },
              },
            },
          },
        };
      }
      return { status: 404, body: {} };
    });
    expect(await loadSiteState(gh, "student", "student.github.io")).toBeNull();
  });
});

describe("getSiteStateGraphQL", () => {
  it("returns broken files with normalized paths", async () => {
    const brokenMd = "---\ntitle: [broken\n---\n";
    const api = "/repos/student/student.github.io";
    const blobs: Record<string, string> = { "sha-ok": postText, "sha-bad": brokenMd };
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === `${api}/git/ref/heads/main`) return { body: { object: { sha: "head1" } } };
      if (call.path === `${api}/git/trees/head1?recursive=1`) {
        return {
          body: {
            tree: [
              { path: "src/content/posts/ok.md", type: "blob", sha: "sha-ok" },
              { path: "src/content/posts/bad.md", type: "blob", sha: "sha-bad" },
              { path: "src/data/profile.json", type: "blob", sha: "sha-profile" },
            ],
          },
        };
      }
      if (call.path === "/graphql") {
        const vars = (call.body as { variables?: Record<string, string> }).variables ?? {};
        const repository: Record<string, { text: string; isBinary: boolean }> = {};
        for (const [key, sha] of Object.entries(vars)) {
          if (!key.startsWith("s")) continue;
          repository[`b${key.slice(1)}`] = { text: blobs[sha] ?? "{}", isBinary: false };
        }
        return { body: { data: { repository } } };
      }
      return { status: 404, body: {} };
    });

    const state = await getSiteStateGraphQL(
      gh,
      {
        owner: "student",
        repo: "student.github.io",
        branch: "main",
        manifest: {
          ...manifest,
          content: { posts: "/src/content/posts/", projects: "src/content/projects/", profile: "src/data/profile.json" },
        },
        url: "https://student.github.io/",
        isUserSite: true,
      },
      null,
    );
    expect(state?.posts.map((p) => p.slug)).toEqual(["ok"]);
    expect(state?.broken).toHaveLength(1);
    expect(state?.broken?.[0]?.path).toBe("src/content/posts/bad.md");
    expect(state?.headSha).toBe("head1");
    expect(calls.some((call) => call.path === `${api}/git/ref/heads/main`)).toBe(true);
  });

  it("marks unreadable blobs broken instead of silently dropping them", async () => {
    const api = "/repos/student/student.github.io";
    const { gh } = makeGitHub((call) => {
      if (call.path === `${api}/git/ref/heads/main`) return { body: { object: { sha: "head1" } } };
      if (call.path === `${api}/git/trees/head1?recursive=1`) {
        return {
          body: {
            tree: [{ path: "src/content/posts/big.md", type: "blob", sha: "sha-big" }],
          },
        };
      }
      if (call.path === "/graphql") {
        return { body: { data: { repository: { b0: { text: null, isBinary: true } } } } };
      }
      if (call.path === `${api}/git/blobs/sha-big`) return { body: { content: "not-base64-utf8", encoding: "base64" } };
      return { status: 404, body: {} };
    });
    const state = await getSiteStateGraphQL(
      gh,
      {
        owner: "student",
        repo: "student.github.io",
        branch: "main",
        manifest,
        url: "https://student.github.io/",
        isUserSite: true,
      },
      null,
    );
    expect(state?.posts).toEqual([]);
    expect(state?.broken?.some((item) => item.path === "src/content/posts/big.md")).toBe(true);
  });

  it("fails closed when the branch ref cannot be read", async () => {
    const { gh } = makeGitHub(() => ({ status: 404, body: { message: "not found" } }));
    await expect(
      getSiteStateGraphQL(
        gh,
        {
          owner: "student",
          repo: "student.github.io",
          branch: "main",
          manifest,
          url: "https://student.github.io/",
          isUserSite: true,
        },
        null,
      ),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});
