import { describe, expect, it } from "vitest";
import {
  applyPendingChanges,
  isValidSlug,
  normalizeDate,
  parsePost,
  parseProfile,
  postChange,
  postPath,
  profileChange,
  projectChange,
  removePostChange,
  removeProjectChange,
  sanitizePendingChanges,
  serializePost,
  splitFrontmatter,
  parseProject,
  serializeProject,
} from "../src/content";
import type { SiteState } from "../src/types";
import { manifest, site } from "./helpers";

describe("frontmatter", () => {
  it("round-trips a post without losing fields", () => {
    const post = {
      slug: "hello-world",
      title: 'He said "hi" — 你好',
      published: "2026-12-11",
      description: "A short note",
      tags: ["随笔", "Astro"],
      cover: "",
      body: "## 标题\n\n正文。",
    };

    const parsed = parsePost("hello-world", serializePost(post));
    expect(parsed).toEqual(post);
  });

  it("keeps field order stable for diffs", () => {
    const text = serializePost({
      slug: "a",
      title: "t",
      published: "2026-01-01",
      description: "",
      tags: [],
      cover: "",
      body: "",
    });
    expect(text.startsWith('---\ntitle: "t"\npublished: 2026-01-01\ndescription: ""')).toBe(true);
  });

  it("tolerates CRLF and missing frontmatter", () => {
    expect(splitFrontmatter("just text").body).toBe("just text");
    const crlf = "---\r\ntitle: \"x\"\r\npublished: 2026-01-01\r\n---\r\nbody";
    expect(parsePost("x", crlf).title).toBe("x");
  });

  it("round-trips projects", () => {
    const project = {
      slug: "demo",
      title: "Demo",
      cover: "/images/demo.png",
      link: "https://example.com",
      description: "d",
      order: 2,
      body: "",
    };
    expect(parseProject("demo", serializeProject(project))).toEqual(project);
  });
});

describe("dates and slugs", () => {
  it("normalizes dates", () => {
    expect(normalizeDate("2026-03-18")).toBe("2026-03-18");
    expect(normalizeDate("Mar 18 2024")).toBe("2024-03-18");
    expect(normalizeDate(new Date(Date.UTC(2024, 2, 18)))).toBe("2024-03-18");
    expect(normalizeDate("not a date")).toBe("");
  });

  it("accepts only safe slugs", () => {
    expect(isValidSlug("hello-world")).toBe(true);
    expect(isValidSlug("2026-12-11")).toBe(true);
    expect(isValidSlug("Hello")).toBe(false);
    expect(isValidSlug("你好")).toBe(false);
    expect(isValidSlug("a/b")).toBe(false);
  });
});

describe("profile", () => {
  it("fills defaults for missing fields", () => {
    expect(parseProfile("{}")).toEqual({
      name: "",
      tagline: "",
      avatar: "",
      bio: "",
      email: "",
      social: [],
    });
  });

  it("survives broken JSON", () => {
    expect(parseProfile("{nope").name).toBe("");
  });
});

describe("paths", () => {
  it("uses the manifest's content dirs", () => {
    expect(postPath(manifest, "hello")).toBe("src/content/posts/hello.md");
    expect(postPath(site.manifest, "hello")).toBe("src/content/posts/hello.md");
  });
});

describe("applyPendingChanges", () => {
  const baseState = (): SiteState => ({
    site,
    profile: { name: "Alice", tagline: "hi", avatar: "", bio: "", email: "", social: [] },
    posts: [
      {
        slug: "old",
        title: "Old",
        published: "2026-01-01",
        description: "",
        tags: [],
        cover: "",
        body: "old body",
      },
      {
        slug: "remove-me",
        title: "Drop",
        published: "2026-01-02",
        description: "",
        tags: [],
        cover: "",
        body: "",
      },
    ],
    projects: [
      { slug: "p1", title: "P1", cover: "", link: "", description: "", order: 2, body: "" },
      { slug: "p2", title: "P2", cover: "", link: "", description: "", order: 1, body: "" },
    ],
    notes: [],
    options: {},
    lastRun: null,
  });

  it("overlays staged post, project, and profile changes in sorted order", () => {
    const next = applyPendingChanges(baseState(), [
      postChange(site.manifest, {
        slug: "old",
        title: "Old Updated",
        published: "2026-01-01",
        description: "",
        tags: ["tagged"],
        cover: "",
        body: "edited",
      }),
      postChange(site.manifest, {
        slug: "new-post",
        title: "New",
        published: "2026-12-14",
        description: "",
        tags: [],
        cover: "",
        body: "hello",
      }),
      removePostChange(site.manifest, "remove-me"),
      projectChange(site.manifest, {
        slug: "p0",
        title: "P0",
        cover: "",
        link: "https://example.com",
        description: "",
        order: 0,
        body: "",
      }),
      removeProjectChange(site.manifest, "p1"),
      profileChange(site.manifest, { name: "Bob", tagline: "updated", avatar: "", bio: "hi", email: "", social: [] }),
    ]);

    expect(next.profile.name).toBe("Bob");
    expect(next.posts.map((p) => [p.slug, p.title, p.tags])).toEqual([
      ["new-post", "New", []],
      ["old", "Old Updated", ["tagged"]],
    ]);
    expect(next.projects.map((p) => p.slug)).toEqual(["p0", "p2"]);
  });

  it("ignores unrelated, nested, or malformed pending drafts without throwing or wiping profile", () => {
    const initial = baseState();
    const corruptChanges = [
      { path: "src/content/posts/nested/bad.md", content: "---\ntitle: x\n---" },
      { path: "src/content/posts/broken.md", content: "---\n: [invalid yaml\n---\nbody" },
      { path: "src/content/blog/legacy-sphere.md", content: "---\ntitle: old\n---\nbody" },
      { path: "src/content/posts/Bad_Slug.md", content: "---\ntitle: bad\n---\nbody" },
      { path: "../escape.md", content: "x" },
      { path: "src/data/site.json", content: "{}" },
      { path: "src/data/profile.json", content: "{broken json" },
    ];
    expect(sanitizePendingChanges(site.manifest, corruptChanges)).toEqual([]);
    expect(sanitizePendingChanges(site.manifest, [{ path: "src/data/profile.json", content: "null" }])).toEqual([]);
    expect(sanitizePendingChanges(site.manifest, [{ path: "src/data/profile.json", content: "[]" }])).toEqual([]);
    expect(sanitizePendingChanges(site.manifest, [{ path: "src/data/profile.json", content: null }])).toEqual([]);

    const next = applyPendingChanges(initial, [
      ...corruptChanges,
      { path: "src/data/profile.json", content: "null" },
    ]);
    expect(next).toBe(initial);
    expect(next.profile.name).toBe("Alice");
    expect(next.posts.map((p) => p.slug)).toEqual(["old", "remove-me"]);
  });

  it("deduplicates duplicate paths in sanitizePendingChanges keeping the latest valid change", () => {
    const first = postChange(site.manifest, {
      slug: "old",
      title: "First",
      published: "2026-01-01",
      description: "",
      tags: [],
      cover: "",
      body: "v1",
    });
    const second = postChange(site.manifest, {
      slug: "old",
      title: "Second",
      published: "2026-01-01",
      description: "",
      tags: [],
      cover: "",
      body: "v2",
    });
    const cleaned = sanitizePendingChanges(site.manifest, [first, second]);
    expect(cleaned).toHaveLength(1);
    expect(cleaned[0]?.content).toContain("Second");
  });
});
