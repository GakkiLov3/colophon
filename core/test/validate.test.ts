import { describe, expect, it } from "vitest";
import { validateManifest, validatePost, validateProfile, validateProject } from "../src/validate";
import type { SiteManifest } from "../src/types";
import { manifest } from "./helpers";

const basePost = {
  slug: "hello-world",
  title: "Hello",
  published: "2026-12-11",
  description: "",
  tags: [],
  cover: "",
  body: "Body",
};

const codes = (issues: { code: string }[]) => issues.map((issue) => issue.code);

describe("validatePost", () => {
  it("passes a clean post", () => {
    expect(validatePost(basePost)).toEqual([]);
  });

  it("requires a title and a real date", () => {
    const issues = validatePost({ ...basePost, title: "  ", published: "2026-13-40" });
    expect(codes(issues)).toEqual(["title_required", "date_invalid"]);
  });

  it("rejects unsafe slugs and bad covers", () => {
    const issues = validatePost({ ...basePost, slug: "Hello World", cover: "images/a.png" });
    expect(codes(issues)).toEqual(["slug_invalid", "image_invalid"]);
  });

  it("warns but does not block long descriptions", () => {
    const issues = validatePost({ ...basePost, description: "x".repeat(240) });
    expect(issues[0]).toMatchObject({ level: "warning", code: "description_long" });
  });
});

describe("validateProject", () => {
  const project = {
    slug: "demo",
    title: "Demo",
    cover: "",
    link: "",
    description: "",
    order: 1,
    body: "Body",
  };

  it("passes a clean project", () => {
    expect(validateProject(project)).toEqual([]);
  });

  it("requires http(s) links", () => {
    expect(codes(validateProject({ ...project, link: "example.com" }))).toEqual(["link_invalid"]);
  });
});

describe("validateProfile", () => {
  it("requires a name", () => {
    const issues = validateProfile({
      name: "",
      tagline: "",
      avatar: "",
      bio: "",
      email: "",
      social: [],
    });
    expect(codes(issues)).toEqual(["name_required"]);
  });

  it("checks social urls", () => {
    const issues = validateProfile({
      name: "A",
      tagline: "",
      avatar: "",
      bio: "",
      email: "a@b.co",
      social: [{ name: "GitHub", url: "github.com/a" }],
    });
    expect(codes(issues)).toEqual(["social_url"]);
  });
});

describe("validateManifest", () => {
  it("passes the real manifest", () => {
    expect(validateManifest(manifest)).toEqual([]);
  });

  it("accepts a valid capability catalog", () => {
    expect(validateManifest({ ...manifest, capabilities: { catalog: 1, provides: ["archive", "tags"] } })).toEqual([]);
  });

  it("reports malformed capability declarations", () => {
    const broken = { ...manifest, capabilities: { catalog: "one", provides: [""] } } as unknown as SiteManifest;
    expect(validateManifest(broken).map((issue) => issue.path)).toEqual([
      ".site.json#capabilities.catalog",
      ".site.json#capabilities.provides",
    ]);
  });

  it("reports missing content paths", () => {
    const broken = { ...manifest, content: { posts: "", projects: "", profile: "" } };
    expect(validateManifest(broken).length).toBeGreaterThan(0);
  });
});
