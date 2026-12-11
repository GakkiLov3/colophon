import { describe, expect, it } from "vitest";
import { createSite, siteUrl } from "../src/site";
import { CoreError } from "../src/errors";
import { makeGitHub, manifest } from "./helpers";

describe("siteUrl", () => {
  it("uses the root for user sites", () => {
    expect(siteUrl("GakkiLov3", "gakkilov3.github.io")).toBe("https://gakkilov3.github.io/");
  });

  it("uses a subpath for project sites", () => {
    expect(siteUrl("student", "my-site")).toBe("https://student.github.io/my-site/");
  });
});

describe("createSite", () => {
  it("refuses to overwrite an existing repo", async () => {
    const { gh } = makeGitHub((call) => {
      if (call.path === "/user") return { body: { login: "student", name: "S", avatar_url: "" } };
      if (call.path === "/repos/student/student.github.io") return { body: { name: "student.github.io" } };
      if (call.path === "/repos/student/student.github.io/contents/.site.json") return { status: 404, body: {} };
      return { status: 404, body: { message: "not found" } };
    });

    await expect(
      createSite(gh, { templateOwner: "colophon", templateRepo: "theme", repoName: "student.github.io" }),
    ).rejects.toMatchObject({ code: "repo_exists" });
  });

  it("generates from the template and enables Pages", async () => {
    let repoChecks = 0;
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === "/user") return { body: { login: "student", name: "S", avatar_url: "" } };
      if (call.path === "/repos/student/student.github.io") {
        repoChecks += 1;
        return repoChecks === 1
          ? { status: 404, body: { message: "not found" } }
          : { body: { name: "student.github.io", default_branch: "main", private: false } };
      }
      if (call.path === "/repos/colophon/theme/generate") return { status: 201, body: {} };
      if (call.path === "/repos/student/student.github.io/pages") return { status: 201, body: {} };
      if (call.path === "/repos/student/student.github.io/contents/.site.json") {
        return { body: { content: btoa(JSON.stringify(manifest)), encoding: "base64", type: "file" } };
      }
      return { status: 404, body: { message: "not found" } };
    });

    const site = await createSite(gh, {
      templateOwner: "colophon",
      templateRepo: "theme",
      repoName: "student.github.io",
    });

    expect(site.url).toBe("https://student.github.io/");
    expect(site.isUserSite).toBe(true);
    const generate = calls.find((call) => call.path.endsWith("/generate"));
    expect(generate?.body).toMatchObject({ owner: "student", name: "student.github.io", private: false });
    expect(calls.some((call) => call.path.endsWith("/pages"))).toBe(true);
  });

  it("maps a missing template to template_unavailable", async () => {
    const { gh } = makeGitHub((call) => {
      if (call.path === "/user") return { body: { login: "student", name: "S", avatar_url: "" } };
      if (call.path === "/repos/student/student.github.io") return { status: 404, body: {} };
      return { status: 404, body: { message: "not found" } };
    });

    await expect(
      createSite(gh, { templateOwner: "colophon", templateRepo: "gone", repoName: "student.github.io" }),
    ).rejects.toMatchObject({ code: "template_unavailable" });
  });

  it("reports a non-Colophon repo clearly", async () => {
    const { gh } = makeGitHub((call) => {
      if (call.path === "/user") return { body: { login: "student", name: "S", avatar_url: "" } };
      if (call.path === "/repos/student/student.github.io") return { body: { name: "x", default_branch: "main" } };
      return { status: 404, body: {} };
    });

    const error = await createSite(gh, {
      templateOwner: "colophon",
      templateRepo: "theme",
      repoName: "student.github.io",
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(CoreError);
    expect((error as CoreError).code).toBe("repo_exists");
    expect((error as CoreError).details).toMatchObject({ isColophon: false });
  });
});
