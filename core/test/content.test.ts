import { describe, expect, it } from "vitest";
import {
  isValidSlug,
  normalizeDate,
  parsePost,
  parseProfile,
  postPath,
  serializePost,
  splitFrontmatter,
  parseProject,
  serializeProject,
} from "../src/content";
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
