import { describe, expect, it } from "vitest";
import {
  applyPendingChanges,
  groupPostEntries,
  groupProjectEntries,
  parseContentFilename,
  parsePostFile,
  parseProjectFile,
  postChanges,
  postTranslationPath,
  removePostChanges,
  sanitizePendingChanges,
  serializePost,
  serializePostTranslation,
  serializeProject,
  serializeProjectTranslation,
} from "../src/content";
import { validatePost, validateProject } from "../src/validate";
import { manifest, site } from "./helpers";
import type { Post, Project } from "../src/types";

const basePost: Post = {
  slug: "half-full",
  title: "半满",
  published: "2026-12-01",
  description: "中文摘要",
  tags: ["随笔"],
  cover: "/uploads/cover.jpg",
  lang: "zh_CN",
  body: "## 中文正文\n\n![图](/uploads/a.jpg)",
};

const baseProject: Project = {
  slug: "lamp",
  title: "台灯",
  cover: "/uploads/cover.jpg",
  link: "https://example.com/lamp",
  description: "中文简介",
  order: 2,
  start: "2026-01",
  end: "2026-06",
  lang: "zh_CN",
  body: "## 中文作品\n\n正文",
};

describe("content translations", () => {
  it("serializes and parses sibling translation files", () => {
    const text = serializePostTranslation(basePost, "en", {
      title: "Half Full",
      description: "English summary",
      body: "## English body\n\n![img](/uploads/a.jpg)",
    });
    expect(text).toMatch(/translationOf: "?half-full"?/);
    expect(text).toMatch(/lang: "?en"?/);
    expect(text).toContain("published: 2026-12-01");
    expect(text).toContain('tags: ["随笔"]');
    const parsed = parsePostFile("half-full.en.md", text);
    expect(parsed.translationOf).toBe("half-full");
    expect(parsed.lang).toBe("en");
    expect(parsed.title).toBe("Half Full");
    expect(parsed.body).toBe("## English body\n\n![img](/uploads/a.jpg)");
    expect(parseContentFilename("half-full.en.md")).toEqual({ slug: "half-full", locale: "en" });
    expect(parseContentFilename("half-full.EN.md")).toBeNull();
  });

  it("rejects mismatched translation filename and frontmatter", () => {
    const text = serializePostTranslation(basePost, "en", { title: "EN", description: "", body: "Body" });
    expect(() => parsePostFile("wrong.en.md", text)).toThrow(/translationOf/);
    expect(() => parsePostFile("half-full.ja.md", text)).toThrow(/lang/);
    expect(() => parsePostFile("half-full.md", text)).toThrow(/译文文件必须命名/);
  });

  it("groups translations into primary entries and reports broken ones", () => {
    const primary = parsePostFile("half-full.md", serializePost(basePost));
    const en = parsePostFile(
      "half-full.en.md",
      serializePostTranslation(basePost, "en", { title: "Half Full", description: "EN", body: "EN body" }),
    );
    const orphan = parsePostFile(
      "orphan.en.md",
      serializePostTranslation({ ...basePost, slug: "orphan" }, "en", { title: "Orphan", description: "", body: "x" }),
    );
    const duplicate = { ...en, title: "Duplicate" };
    const grouped = groupPostEntries([primary, en, orphan, duplicate]);
    expect(grouped.posts).toHaveLength(1);
    const merged = grouped.posts.find((post) => post.slug === "half-full")!;
    expect(merged.translations?.en).toEqual({ title: "Half Full", description: "EN", body: "EN body" });
    expect(grouped.broken.map((item) => item.reason).join(" ")).toMatch(/缺少主条目/);
    expect(grouped.broken.map((item) => item.reason).join(" ")).toMatch(/已经有 en 译文/);
  });

  it("groups project translations", () => {
    const primary = parseProjectFile("lamp.md", serializeProject(baseProject));
    const en = parseProjectFile(
      "lamp.en.md",
      serializeProjectTranslation(baseProject, "en", { title: "Lamp", description: "EN", body: "EN body" }),
    );
    const grouped = groupProjectEntries([primary, en]);
    expect(grouped.broken).toEqual([]);
    expect(grouped.projects[0]?.translations?.en?.title).toBe("Lamp");
  });

  it("emits Changes for primary + translations and removes them together", () => {
    const post: Post = {
      ...basePost,
      translations: { en: { title: "Half Full", description: "EN", body: "EN body" } },
    };
    const changes = postChanges(manifest, post);
    expect(changes.map((change) => change.path)).toEqual([
      postTranslationPath(manifest, "half-full", "zh_CN").replace(/\.zh_CN\.md$/, ".md"),
      postTranslationPath(manifest, "half-full", "en"),
    ]);
    expect(changes[1]?.content).toMatch(/translationOf: "?half-full"?/);
    expect(removePostChanges(manifest, post).map((change) => change.path)).toEqual([
      postTranslationPath(manifest, "half-full", "zh_CN").replace(/\.zh_CN\.md$/, ".md"),
      postTranslationPath(manifest, "half-full", "en"),
    ]);
    expect(removePostChanges(manifest, post).every((change) => change.content === null)).toBe(true);
  });

  it("sanitizes and applies pending translation changes", () => {
    const post: Post = {
      ...basePost,
      translations: { en: { title: "Half Full", description: "EN", body: "EN body" } },
    };
    const changes = postChanges(manifest, post);
    expect(sanitizePendingChanges(manifest, changes)).toHaveLength(2);
    const state = applyPendingChanges(
      {
        site,
        profile: { name: "", tagline: "", avatar: "", bio: "", email: "", social: [] },
        posts: [],
        projects: [],
        notes: [],
        options: {},
        lastRun: null,
      },
      changes,
    );
    expect(state.posts[0]?.translations?.en?.title).toBe("Half Full");

    const removed = applyPendingChanges(
      state,
      removePostChanges(manifest, { slug: "half-full", translations: { en: { title: "x", description: "", body: "" } } }),
    );
    expect(removed.posts).toHaveLength(0);
  });

  it("validates primary and translation language rules", () => {
    expect(validatePost(basePost).filter((issue) => issue.level === "error")).toEqual([]);
    const dup = validatePost({
      ...basePost,
      translations: { zh_CN: { title: "重复", description: "", body: "x" } },
    });
    expect(dup.some((issue) => issue.code === "lang_duplicate")).toBe(true);
    const bad = validatePost({
      ...basePost,
      lang: "xx",
      translations: { en: { title: "", description: "", body: "x" } },
    });
    expect(bad.some((issue) => issue.code === "lang_invalid")).toBe(true);
    expect(bad.some((issue) => issue.code === "title_required" && issue.path.includes("half-full.en.md"))).toBe(true);
    expect(validateProject(baseProject).filter((issue) => issue.level === "error")).toEqual([]);
  });
});
