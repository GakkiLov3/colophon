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
      content: { posts: "/src/content/blog/", projects: "src/content/projects/", profile: "src/data/profile.json" },
    };
    const { gh } = makeGitHub((call) => {
      if (call.path === "/graphql") {
        return {
          body: {
            data: {
              viewer: { login: "student", name: "Student", avatarUrl: "" },
              repository: {
                defaultBranchRef: { name: "main" },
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
    const { gh } = makeGitHub((call) => {
      if (call.path === "/graphql") {
        return {
          body: {
            data: {
              repository: {
                profile: { text: "{}" },
                options: { text: "{}" },
                posts: {
                  entries: [
                    { name: "ok.md", object: { text: postText } },
                    { name: "bad.md", object: { text: brokenMd } },
                  ],
                },
                projects: { entries: [] },
              },
            },
          },
        };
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
  });

  it("reads headSha from the site branch ref and passes qualified ref name", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === "/graphql") {
        return {
          body: {
            data: {
              repository: {
                ref: { target: { oid: "graph-head" } },
                profile: { text: "{}" },
                options: { text: "{}" },
                posts: { entries: [] },
                projects: { entries: [] },
              },
            },
          },
        };
      }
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
    expect(state?.headSha).toBe("graph-head");
    const variables = (calls[0]?.body as { variables?: { ref?: string } }).variables;
    expect(variables?.ref).toBe("refs/heads/main");
  });
});
