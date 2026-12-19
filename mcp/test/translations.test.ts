import { describe, expect, it } from "vitest";
import { AgentSession } from "../src/session";
import { createFakeGitHub } from "./fake-github";

type SiteView = {
  posts: { slug: string; title: string; body?: string; lang?: string; translations?: Record<string, { title: string; description: string; body?: string }> }[];
  projects: { slug: string; title: string; lang?: string; translations?: Record<string, { title: string; description: string }> }[];
};

describe("AgentSession translations", () => {
  it("stages, publishes, updates, removes and deletes post translations", async () => {
    const { gh, state } = createFakeGitHub();
    const session = new AgentSession();

    const staged = await session.upsertPost(gh, {
      site: "my-site",
      slug: "hello",
      lang: "zh_CN",
      translations: {
        en: { title: "Hello EN", description: "EN summary", body: "Hello EN body.\n\n![img](/uploads/a.jpg)" },
      },
    });
    expect(staged.issues).toEqual([]);
    expect(staged.post).toMatchObject({ slug: "hello", lang: "zh_CN" });
    expect((staged.post as { translations?: Record<string, unknown> }).translations?.en).toMatchObject({ title: "Hello EN" });

    const preview = await session.previewChanges(gh, "my-site");
    const entries = preview.changes as { kind: string; action: string; slug?: string; locale?: string; content?: string }[];
    const translationEntry = entries.find((entry) => entry.kind === "post" && entry.locale === "en");
    expect(translationEntry).toBeTruthy();
    expect(translationEntry?.content).toMatch(/translationOf: "?hello"?/);
    expect(translationEntry?.content).toContain("Hello EN body.");

    const active = (await session.getSite(gh, "my-site")) as SiteView;
    expect(active.posts[0]?.translations?.en?.title).toBe("Hello EN");
    const light = (await session.getSite(gh, "my-site", false)) as SiteView;
    expect(light.posts[0]?.lang).toBe("zh_CN");
    expect(light.posts[0]?.translations?.en).toEqual({ title: "Hello EN", description: "EN summary" });

    const checked = await session.validate(gh, "my-site");
    expect(checked).toMatchObject({ ok: true, errors: 0 });

    const published = await session.publish(gh, "my-site");
    expect(published.status).toBe("committed");
    expect(state.files.has("src/content/posts/hello.en.md")).toBe(true);
    expect(state.files.get("src/content/posts/hello.en.md")).toContain("Hello EN body.");

    // Partial translation patch keeps omitted fields from the existing translation.
    const updated = await session.upsertPost(gh, {
      site: "my-site",
      slug: "hello",
      translations: { en: { title: "Hello EN v2" } },
    });
    expect((updated.post as { translations?: Record<string, { title: string; body: string }> }).translations?.en).toMatchObject({
      title: "Hello EN v2",
      body: "Hello EN body.\n\n![img](/uploads/a.jpg)",
    });
    await session.publish(gh, "my-site");
    expect(state.files.get("src/content/posts/hello.en.md")).toContain("Hello EN v2");
    expect(state.files.get("src/content/posts/hello.en.md")).toContain("Hello EN body.");

    // null removes an existing translation; a new locale creates another translation file.
    await session.upsertPost(gh, {
      site: "my-site",
      slug: "hello",
      translations: { en: null, ja: { title: "こんにちは", body: "こんにちは本文" } },
    });
    const removalPreview = await session.previewChanges(gh, "my-site");
    expect(
      (removalPreview.changes as { kind: string; action: string; locale?: string }[]).some(
        (entry) => entry.kind === "post" && entry.action === "delete" && entry.locale === "en",
      ),
    ).toBe(true);
    await session.publish(gh, "my-site");
    expect(state.files.has("src/content/posts/hello.en.md")).toBe(false);
    expect(state.files.has("src/content/posts/hello.ja.md")).toBe(true);

    // Deleting the primary entry also removes its translations.
    await session.deleteContent(gh, { site: "my-site", kind: "post", slug: "hello" });
    const deletePreview = await session.previewChanges(gh, "my-site");
    expect(
      (deletePreview.changes as { kind: string; action: string; locale?: string }[]).filter(
        (entry) => entry.kind === "post" && entry.action === "delete",
      ).length,
    ).toBeGreaterThanOrEqual(2);
    await session.publish(gh, "my-site");
    expect(state.files.has("src/content/posts/hello.md")).toBe(false);
    expect(state.files.has("src/content/posts/hello.ja.md")).toBe(false);
  });

  it("supports project translations and exposes them in metadata", async () => {
    const { gh, state } = createFakeGitHub();
    const session = new AgentSession();
    const created = await session.upsertProject(gh, {
      site: "my-site",
      slug: "lamp",
      title: "台灯",
      description: "可更换灯罩的台灯",
      body: "## 过程\n\n正文",
      lang: "zh_CN",
      translations: { en: { title: "Lamp", description: "A repairable lamp", body: "## Process\n\nBody" } },
    });
    expect(created.issues).toEqual([]);
    const light = (await session.getSite(gh, "my-site", false)) as SiteView;
    expect(light.projects.find((project) => project.slug === "lamp")?.translations?.en).toEqual({
      title: "Lamp",
      description: "A repairable lamp",
    });
    await session.publish(gh, "my-site");
    expect(state.files.has("src/content/projects/lamp.md")).toBe(true);
    expect(state.files.has("src/content/projects/lamp.en.md")).toBe(true);
    expect(state.files.get("src/content/projects/lamp.en.md")).toContain("## Process");
  });
});

describe("AgentSession translation deletion boundaries", () => {
  it("does not stage or preview deletion for translations added only in the session", async () => {
    const { gh, state } = createFakeGitHub();
    const session = new AgentSession();
    await session.upsertPost(gh, { site: "my-site", slug: "hello", title: "Hello" });
    await session.publish(gh, "my-site");

    await session.upsertPost(gh, {
      site: "my-site",
      slug: "hello",
      translations: { en: { title: "Hello EN", description: "EN", body: "EN body" } },
    });
    const deleted = await session.deleteContent(gh, { site: "my-site", kind: "post", slug: "hello" });
    expect(deleted.status).toBe("staged");

    const preview = await session.previewChanges(gh, "my-site");
    const deletes = (preview.changes as { kind: string; action: string; slug?: string; locale?: string }[]).filter(
      (entry) => entry.kind === "post" && entry.action === "delete" && entry.slug === "hello",
    );
    expect(deletes).toHaveLength(1);
    expect(deletes[0]?.locale).toBeUndefined();

    await session.publish(gh, "my-site");
    expect(state.files.has("src/content/posts/hello.md")).toBe(false);
    expect(state.files.has("src/content/posts/hello.en.md")).toBe(false);
  });

  it("removes staged translation files when deleting an unpublished draft", async () => {
    const { gh } = createFakeGitHub();
    const session = new AgentSession();
    await session.upsertPost(gh, {
      site: "my-site",
      slug: "draft-post",
      title: "Draft",
      body: "Draft body.",
      translations: { en: { title: "Draft EN", description: "EN", body: "EN body" } },
    });
    const deleted = await session.deleteContent(gh, { site: "my-site", kind: "post", slug: "draft-post" });
    expect(deleted.status).toBe("unstaged");
    const preview = await session.previewChanges(gh, "my-site");
    expect((preview.changes as { kind: string }[]).filter((entry) => entry.kind === "post")).toHaveLength(0);
  });

  it("rejects invalid translation locale keys even when removing with null", async () => {
    const { gh } = createFakeGitHub();
    const session = new AgentSession();
    await session.upsertPost(gh, { site: "my-site", slug: "hello", title: "Hello" });
    await expect(
      session.upsertPost(gh, { site: "my-site", slug: "hello", translations: { "../x": null } }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      session.upsertPost(gh, { site: "my-site", slug: "hello", translations: { fr: { title: "Bonjour" } } }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    const preview = await session.previewChanges(gh, "my-site");
    expect((preview.changes as { kind: string; locale?: string }[]).some((entry) => entry.locale)).toBe(false);
  });

  it("reports repo_archived for archived explicit targets when the account has no active sites", async () => {
    const { gh } = createFakeGitHub({ includeActiveSites: false });
    const session = new AgentSession();
    await expect(session.resolveSite(gh, "legacy-site")).rejects.toMatchObject({ code: "repo_archived" });
    await expect(session.resolveSite(gh, "https://student.github.io/")).rejects.toMatchObject({ code: "repo_archived" });
    await expect(session.resolveSite(gh)).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("AgentSession translation extras", () => {
  function addFrontmatterLine(file: string, line: string): string {
    const close = file.indexOf("\n---", 4);
    return `${file.slice(0, close)}\n${line}${file.slice(close)}`;
  }

  it("keeps translation-only frontmatter extras through partial patches for posts and projects", async () => {
    const { gh, state } = createFakeGitHub();
    const first = new AgentSession();
    await first.upsertPost(gh, {
      site: "my-site",
      slug: "hello",
      title: "Hello",
      translations: { en: { title: "Hello EN", description: "EN", body: "Original EN body." } },
    });
    await first.upsertProject(gh, {
      site: "my-site",
      slug: "lamp",
      title: "台灯",
      description: "可修复台灯",
      body: "原正文",
      translations: { en: { title: "Lamp", description: "A repairable lamp", body: "Original lamp body." } },
    });
    await first.publish(gh, "my-site");
    state.files.set(
      "src/content/posts/hello.en.md",
      addFrontmatterLine(state.files.get("src/content/posts/hello.en.md")!, "translationOnly: keep-en"),
    );
    state.files.set(
      "src/content/projects/lamp.en.md",
      addFrontmatterLine(state.files.get("src/content/projects/lamp.en.md")!, "translationOnly: keep-lamp-en"),
    );

    const second = new AgentSession();
    await second.upsertPost(gh, {
      site: "my-site",
      slug: "hello",
      translations: { en: { body: "Patched EN body." } },
    });
    await second.upsertProject(gh, {
      site: "my-site",
      slug: "lamp",
      translations: { en: { title: "Patched Lamp EN" } },
    });
    await second.publish(gh, "my-site");

    const postEn = state.files.get("src/content/posts/hello.en.md") ?? "";
    expect(postEn).toContain("translationOnly: keep-en");
    expect(postEn).toContain("Patched EN body.");
    const lampEn = state.files.get("src/content/projects/lamp.en.md") ?? "";
    expect(lampEn).toContain("translationOnly: keep-lamp-en");
    expect(lampEn).toContain("Patched Lamp EN");
    expect(lampEn).toContain("Original lamp body.");
  });
});
