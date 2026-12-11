import { describe, expect, it } from "vitest";
import { loadSiteState } from "../src/graphql-site";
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
              defaultBranchRef: { name: "main" },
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

    const graphqlCalls = calls.filter((call) => call.path === "/graphql");
    expect(graphqlCalls).toHaveLength(1);
    expect(calls.filter((call) => call.path.includes("/contents/"))).toHaveLength(0);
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
});
