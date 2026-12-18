import { describe, expect, it } from "vitest";
import { AgentSession, publicIssue } from "../src/session";
import { createFakeGitHub } from "./fake-github";

type SiteView = {
  site: {
    id: string;
    repo: string;
    owner: string;
    theme: { id: string | null; name: string; options: { key: string }[] };
    supportsNotes: boolean;
  };
  posts: { slug: string; title: string; body?: string; published?: string; tags?: string[] }[];
  projects: unknown[];
  profile: { name: string };
  options: Record<string, unknown>;
  pending: unknown[];
  pendingStale?: boolean;
};
const view = (value: unknown) => value as SiteView;

const config = {
  skeleton: { owner: "GakkiLov3", repo: "colophon-template" },
  themes: { owner: "GakkiLov3", repo: "colophon-themes" },
};

describe("AgentSession", () => {
  it("lists templates and sites without raw theme directories", async () => {
    const { gh } = createFakeGitHub();
    const session = new AgentSession();
    const themes = await session.listTemplates(gh, config);
    expect(themes.themes.map((theme) => theme.id)).toEqual(["fuwari", "sphere"]);
    expect(JSON.stringify(themes)).not.toContain('"dir"');
    const sites = await session.getSite(gh);
    expect(sites).toMatchObject({ sites: [{ repo: "my-site", url: "https://student.github.io/my-site/" }] });
  });

  it("gets site content and metadata without exposing file paths", async () => {
    const { gh } = createFakeGitHub();
    const session = new AgentSession();
    const result = view(await session.getSite(gh, "my-site"));
    expect(result.site).toMatchObject({
      id: "student/my-site",
      repo: "my-site",
      theme: { id: "fuwari", name: "Fuwari" },
      supportsNotes: false,
    });
    expect(result.posts).toHaveLength(1);
    expect(result.posts[0]).toMatchObject({ slug: "hello", title: "Hello", body: "Hello body." });
    expect(result.profile.name).toBe("Demo");
    expect(JSON.stringify(result)).not.toContain("src/content/");
    expect(result.site.theme.options.map((option) => option.key)).toEqual(["themeColorHue", "features.rss"]);
    const light = view(await session.getSite(gh, "my-site", false));
    expect(light.posts[0]).not.toHaveProperty("body");
  });

  it("stages, validates and publishes a new post in one commit", async () => {
    const { gh, state, calls } = createFakeGitHub();
    const session = new AgentSession();
    const staged = await session.upsertPost(
      gh,
      { site: "my-site", slug: "new-post", title: "New Post", tags: ["  a  ", "", "a", "b"], body: "Fresh body" },
      new Date(2026, 11, 18),
    );
    expect(staged.status).toBe("staged");
    expect(staged.post.published).toBe("2026-12-18");
    expect(staged.post.tags).toEqual(["a", "b"]);
    expect(staged.pending).toEqual([{ kind: "post", action: "create", slug: "new-post", title: "New Post" }]);
    expect(state.files.has("src/content/posts/new-post.md")).toBe(false);
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);
    expect(staged.issues).toEqual([]);

    const checked = await session.validate(gh, "my-site");
    expect(checked).toMatchObject({ ok: true, errors: 0, pending: [{ kind: "post", slug: "new-post", action: "create" }] });
    const active = view(await session.getSite(gh, "my-site"));
    expect(active.posts.map((post) => post.slug)).toContain("new-post");
    expect(active.pending).toHaveLength(1);

    const published = await session.publish(gh, "my-site");
    expect(published.status).toBe("committed");
    expect(published.summary).toEqual([
      { kind: "post", action: "create", slug: "new-post", title: "New Post" },
      { kind: "agentGuide", action: "update" },
    ]);
    expect(published.files).toBe(2);
    expect(state.files.has("src/content/posts/new-post.md")).toBe(true);
    expect(state.files.get("AGENTS.md")).toContain("<!-- colophon:agents-guide:start -->");
    expect(state.files.get("src/content/posts/new-post.md")).toContain('title: "New Post"');
    expect(state.files.get("src/content/posts/new-post.md")).toContain("Fresh body");
    expect(session.hasPending).toBe(false);

    const status = await session.getStatus(gh, "my-site", published.commitSha);
    expect(status).toMatchObject({ state: "done", site: "student/my-site" });
    expect((status as { run: { sha: string } }).run.sha).toBe(published.commitSha);
  });

  it("auto-generates a slug when omitted and preserves omitted fields when updating", async () => {
    const { gh } = createFakeGitHub();
    const session = new AgentSession();
    const created = await session.upsertPost(
      gh,
      { title: "Auto", body: "Auto body" },
      new Date(2026, 0, 5),
    );
    expect(created.post.slug).toMatch(/^post-20260105-[a-f0-9]{4}$/);
    expect(created.post.published).toBe("2026-01-05");

    const updated = await session.upsertPost(gh, { slug: "hello", title: "Hello edited" });
    expect(updated.post).toMatchObject({
      slug: "hello",
      title: "Hello edited",
      published: "2026-12-01",
      description: "First post",
      tags: ["start"],
      body: "Hello body.",
    });
    expect(updated.pending).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "post", action: "update", slug: "hello" }),
        expect.objectContaining({ kind: "post", action: "create" }),
      ]),
    );
  });

  it("rejects invalid post input without leaving an empty pending session", async () => {
    const { gh, calls } = createFakeGitHub();
    const session = new AgentSession();
    await expect(session.upsertPost(gh, { slug: "Bad Slug", title: "T", body: "x" })).rejects.toMatchObject({
      code: "invalid_input",
      details: { issues: [expect.objectContaining({ code: "slug_invalid" })] },
    });
    expect(session.hasPending).toBe(false);
    await expect(session.upsertPost(gh, { slug: "bad-date", title: "T", published: "2026-02-30", body: "x" })).rejects.toMatchObject({
      code: "invalid_input",
    });
    expect(session.hasPending).toBe(false);
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);
  });

  it("keeps earlier staged changes when a later edit is invalid", async () => {
    const { gh } = createFakeGitHub();
    const session = new AgentSession();
    await session.upsertPost(gh, { slug: "good", title: "Good", body: "Body" });
    await expect(session.upsertPost(gh, { slug: "bad", title: "", body: "Body" })).rejects.toMatchObject({ code: "invalid_input" });
    expect(session.hasPending).toBe(true);
    expect(session.pendingView()).toEqual([{ kind: "post", action: "create", slug: "good", title: "Good" }]);
    const result = await session.upsertPost(gh, { slug: "good", title: "Good 2" });
    expect(result.post.body).toBe("Body");
    expect(result.pending).toHaveLength(1);
  });

  it("updates profile partially and validates social links", async () => {
    const { gh, state } = createFakeGitHub();
    const session = new AgentSession();
    const staged = await session.updateProfile(gh, { name: "New Name", social: [{ name: "GitHub", url: "https://github.com/new" }] });
    expect(staged.profile).toEqual({
      name: "New Name",
      tagline: "Hello",
      avatar: "",
      bio: "Bio",
      email: "",
      social: [{ name: "GitHub", url: "https://github.com/new" }],
    });
    expect(staged.pending).toEqual([{ kind: "profile", action: "update" }]);
    await session.publish(gh);
    expect(JSON.parse(state.files.get("src/data/profile.json") ?? "{}")).toMatchObject({ name: "New Name" });

    await expect(session.updateProfile(gh, { name: "" })).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      session.updateProfile(gh, { social: [{ name: "bad", url: "javascript:alert(1)" }] }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(session.hasPending).toBe(false);
  });

  it("stages site settings and menu updates and publishes them", async () => {
    const { gh, state } = createFakeGitHub();
    const session = new AgentSession();
    const staged = await session.updateOptions(gh, {
      patch: { lang: "en", themeColorHue: 180, menu: [{ label: " 文章 ", href: "/posts/" }] },
    });
    expect(staged).toMatchObject({
      status: "staged",
      options: { lang: "en", themeColorHue: 180, menu: [{ label: "文章", href: "/posts/" }] },
      pending: [{ kind: "site", action: "update", keys: ["lang", "menu", "themeColorHue"] }],
    });
    expect(state.files.get("src/data/site.json")).toBe(JSON.stringify({ lang: "zh_CN" }));

    const checked = await session.validate(gh, "my-site");
    expect(checked.ok).toBe(true);
    await session.publish(gh, "my-site");
    expect(JSON.parse(state.files.get("src/data/site.json") ?? "{}")).toEqual({
      lang: "en",
      themeColorHue: 180,
      menu: [{ label: "文章", href: "/posts/" }],
    });
  });

  it("rejects invalid settings without staging them", async () => {
    const { gh, calls } = createFakeGitHub();
    const session = new AgentSession();
    await expect(session.updateOptions(gh, { patch: { menu: [{ label: "x", href: "/missing/" }] } })).rejects.toMatchObject({
      code: "invalid_input",
    });
    await expect(session.updateOptions(gh, { patch: { lang: "fr" } })).rejects.toMatchObject({ code: "invalid_input" });
    await expect(session.updateOptions(gh, { patch: { themeColorHue: 400 } })).rejects.toMatchObject({ code: "invalid_input" });
    expect(session.hasPending).toBe(false);
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);
  });

  it("keeps staged changes when the remote branch moves and rejects stale publish", async () => {
    const { gh, state } = createFakeGitHub();
    const session = new AgentSession();
    await session.upsertPost(gh, { slug: "conflict", title: "Conflict", body: "Mine" });
    state.head = "remote-moved";
    await expect(session.publish(gh)).rejects.toMatchObject({ code: "commit_conflict" });
    expect(session.hasPending).toBe(true);
    await expect(session.upsertPost(gh, { slug: "other", title: "Other", body: "x" })).rejects.toMatchObject({
      code: "commit_conflict",
    });
    const get = view(await session.getSite(gh, "my-site"));
    expect(get).toMatchObject({ pendingStale: true, pending: [{ kind: "post", slug: "conflict" }] });
    const discarded = await session.discardChanges(gh);
    expect(discarded).toMatchObject({ discarded: true, files: 1 });
    expect(session.hasPending).toBe(false);
  });

  it("refuses publish with no pending changes and discards safely", async () => {
    const { gh } = createFakeGitHub();
    const session = new AgentSession();
    await expect(session.publish(gh)).rejects.toMatchObject({ code: "invalid_input" });
    expect(await session.discardChanges(gh)).toEqual({ discarded: false, files: 0, summary: [] });
  });

  it("formats issues without exposing repository paths", () => {
    expect(publicIssue({ level: "error", path: "posts/a.md#title", code: "title_required", message: "no" })).toEqual({
      level: "error",
      scope: "post",
      slug: "a",
      field: "title",
      code: "title_required",
      message: "no",
    });
    expect(publicIssue({ level: "error", path: "site.json#menu[0].href", code: "menu_invalid", message: "bad" })).toMatchObject({
      scope: "site",
      field: "menu[0].href",
    });
    expect(publicIssue({ level: "error", path: "profile.social[0].url", code: "social_url", message: "bad", hint: "fix" })).toMatchObject({
      scope: "profile",
      field: "social[0].url",
      hint: "fix",
    });
    expect(publicIssue({ level: "error", path: "src/content/posts/x.md", code: "broken_content", message: "broken" }).scope).toBe("content");
  });
});
