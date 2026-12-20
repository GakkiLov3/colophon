import { describe, expect, it } from "vitest";
import { AgentSession, publicIssue, type PendingSession } from "../src/session";
import { createFakeGitHub, testCactusManifest, testManifest, testNotesManifest } from "./fake-github";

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
  lastRun?: unknown;
  pending: unknown[];
  pendingSite?: string;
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
    expect(themes.themes.map((theme) => theme.id)).toEqual(["fuwari", "sphere", "cactus"]);
    expect(JSON.stringify(themes)).not.toContain('"dir"');
    const fuwari = themes.themes.find((theme) => theme.id === "fuwari");
    expect(fuwari).toMatchObject({
      languages: ["zh_CN", "en"],
      supportsNotes: false,
      capabilities: { catalog: 1, provides: [] },
    });
    expect(fuwari?.options).toContainEqual({ key: "themeColorHue", type: "number", default: 250 });
    const sphere = themes.themes.find((theme) => theme.id === "sphere");
    expect(sphere).toMatchObject({
      supportsNotes: true,
      capabilities: { catalog: 1, provides: ["notes"] },
    });
    expect(sphere?.routes?.some((route) => route.path === "/notes/")).toBe(true);
    const cactus = themes.themes.find((theme) => theme.id === "cactus");
    expect(cactus).toMatchObject({
      languages: ["zh_CN", "en"],
      supportsNotes: true,
      capabilities: { catalog: 1, provides: ["notes", "katex", "search"] },
    });
    expect(cactus?.options).toContainEqual({
      key: "features.katex",
      type: "boolean",
      default: true,
      requires: "katex",
    });
    expect(cactus?.routes?.map((route) => route.path)).toContain("/notes/");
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
      { kind: "agentGuide", action: "create" },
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
    await expect(session.updateOptions(gh, { patch: { postsPerPage: 10.5 } })).rejects.toMatchObject({
      code: "invalid_input",
      details: { issues: [expect.objectContaining({ path: "site.json#postsPerPage", code: "option_type" })] },
    });
    await expect(session.updateOptions(gh, { patch: { banner: { position: "side" } } })).rejects.toMatchObject({
      code: "invalid_input",
      details: { issues: [expect.objectContaining({ path: "site.json#banner.position", code: "option_type" })] },
    });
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

  it("only discards staged changes when the target site identifier matches exactly", async () => {
    const { gh } = createFakeGitHub();
    const session = new AgentSession();
    await session.upsertPost(gh, { slug: "keep", title: "Keep", body: "Mine" });
    for (const target of ["my", "site", "https://github.com/student/my"]) {
      await expect(session.discardChanges(gh, target)).rejects.toMatchObject({ code: "invalid_input" });
      expect(session.hasPending).toBe(true);
    }
    const discarded = await session.discardChanges(gh, "https://student.github.io/my-site/");
    expect(discarded).toMatchObject({ discarded: true, files: 1 });
    expect(session.hasPending).toBe(false);
  });

  it("rejects secret or unknown site options in update_options, validate and publish", async () => {
    const { gh, calls } = createFakeGitHub();
    const session = new AgentSession();
    await expect(
      session.updateOptions(gh, {
        patch: { analytics: { id: "abc", key: "SUPER-SECRET-KEY" }, totallyUnknown: "x" },
      }),
    ).rejects.toMatchObject({
      code: "invalid_input",
      details: { issues: expect.arrayContaining([
        expect.objectContaining({ code: "secret_field", path: "site.json#analytics.key" }),
        expect.objectContaining({ code: "option_unknown", path: "site.json#totallyUnknown" }),
      ]) },
    });
    expect(session.hasPending).toBe(false);
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);

    // A pre-existing malicious/legacy site.json is caught by validate and blocks publish.
    const forged = createFakeGitHub();
    forged.state.files.set(
      "src/data/site.json",
      JSON.stringify({ analytics: { id: "abc", key: "SUPER-SECRET-KEY" }, totallyUnknown: "x" }),
    );
    const forgedSession = new AgentSession();
    const checked = await forgedSession.validate(forged.gh, "my-site");
    expect(checked.ok).toBe(false);
    expect(checked.issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ scope: "site", field: "analytics.key", code: "secret_field" }),
      expect.objectContaining({ scope: "site", field: "totallyUnknown", code: "option_unknown" }),
    ]));
    expect(JSON.stringify(checked)).not.toContain("src/data");
    await forgedSession.upsertPost(forged.gh, { slug: "blocked", title: "Blocked", body: "Body" });
    await expect(forgedSession.publish(forged.gh)).rejects.toMatchObject({ code: "invalid_input" });
    expect(forged.state.head).toBe("head1");
    expect(forged.state.files.has("src/content/posts/blocked.md")).toBe(false);
  });

  it("deep-merges partial identity and nested option updates, preserving siblings", async () => {
    const { gh, state } = createFakeGitHub();
    state.files.set(
      "src/data/site.json",
      JSON.stringify({
        lang: "zh_CN",
        identity: { logo: "/uploads/logo.png", favicon: "/uploads/fav.ico", footer: "old" },
        analytics: { id: "old-site", showOnSite: false },
        features: { rss: true, robots: true },
        banner: { src: "/uploads/banner.png", position: "top" },
      }),
    );
    const session = new AgentSession();
    const staged = await session.updateOptions(gh, {
      patch: { identity: { footer: "new" }, features: { rss: false }, analytics: { id: "new-site" } },
    });
    expect(staged.options).toEqual({
      lang: "zh_CN",
      identity: { logo: "/uploads/logo.png", favicon: "/uploads/fav.ico", footer: "new" },
      analytics: { id: "new-site", showOnSite: false },
      features: { rss: false, robots: true },
      banner: { src: "/uploads/banner.png", position: "top" },
    });
    await session.publish(gh, "my-site");
    expect(JSON.parse(state.files.get("src/data/site.json") ?? "{}")).toEqual(staged.options);
  });

  it("preserves unknown post frontmatter and profile fields when MCP updates contract fields", async () => {
    const { gh, state } = createFakeGitHub();
    state.files.set(
      "src/content/posts/hello.md",
      `---\ntitle: "Hello"\npublished: 2026-12-01\ndescription: "First post"\ntags: ["start"]\ncover: ""\ndraft: true\ncustomField: keep-me\n---\n\nHello body.\n`,
    );
    state.files.set(
      "src/data/profile.json",
      JSON.stringify({ name: "Demo", tagline: "Hello", avatar: "", bio: "Bio", email: "", social: [], customKey: "keep-profile" }),
    );
    const session = new AgentSession();
    await session.upsertPost(gh, { slug: "hello", title: "Hello edited" });
    await session.updateProfile(gh, { tagline: "Tagline edited" });
    await session.publish(gh, "my-site");
    const post = state.files.get("src/content/posts/hello.md") ?? "";
    expect(post).toContain('title: "Hello edited"');
    expect(post).toContain("draft: true");
    expect(post).toContain("customField: keep-me");
    expect(post.match(/^title:/gm)).toHaveLength(1);
    const profile = JSON.parse(state.files.get("src/data/profile.json") ?? "{}") as Record<string, unknown>;
    expect(profile).toMatchObject({ tagline: "Tagline edited", customKey: "keep-profile", name: "Demo" });
  });

  it("returns the latest run summary from get_site and isolates another site's pending state", async () => {
    const { gh } = createFakeGitHub();
    const session = new AgentSession();
    const before = view(await session.getSite(gh, "my-site"));
    expect(before.lastRun).toBeNull();
    await session.upsertPost(gh, { slug: "with-run", title: "With run", body: "Body" });
    const published = await session.publish(gh, "my-site");
    const after = view(await session.getSite(gh, "my-site"));
    expect(after.lastRun).toMatchObject({ id: 101, status: "completed", conclusion: "success" });
    expect(after.pending).toEqual([]);
    expect(JSON.stringify(after.lastRun)).not.toContain("src/content");

    // Simulate a staged change belonging to another site: get_site(target) must not label it as pending here.
    await session.upsertPost(gh, { slug: "foreign", title: "Foreign", body: "Body" });
    const internal = session as unknown as { pending: { key: string; site: { owner: string; repo: string } } };
    internal.pending = { ...internal.pending!, key: "student/other-site", site: { owner: "student", repo: "other-site" } };
    const isolated = view(await session.getSite(gh, "my-site"));
    expect(isolated.pending).toEqual([]);
    expect(isolated.pendingSite).toBe("student/other-site");
    expect(JSON.stringify(isolated)).not.toContain('"slug": "foreign"');
    void published;
  });

  it("serializes concurrent staging calls instead of losing one pending change", async () => {
    const { gh } = createFakeGitHub();
    const original = gh.request.bind(gh);
    const slowGh = gh as unknown as { request: typeof gh.request };
    slowGh.request = (async (...args: Parameters<typeof gh.request>) => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return original(...args);
    }) as typeof gh.request;
    const session = new AgentSession();
    const [a, b] = await Promise.all([
      session.upsertPost(gh, { slug: "concurrent-a", title: "A", body: "A body" }),
      session.upsertPost(gh, { slug: "concurrent-b", title: "B", body: "B body" }),
    ]);
    expect(a.status).toBe("staged");
    expect(b.status).toBe("staged");
    const checked = await session.validate(gh, "my-site");
    expect(checked.ok).toBe(true);
    const pending = checked.pending as { slug?: string }[];
    expect(pending.map((item) => item.slug).sort()).toEqual(["concurrent-a", "concurrent-b"]);
  });

  it("queues discard behind concurrent staging without requiring auth", async () => {
    const { gh, calls } = createFakeGitHub();
    const session = new AgentSession();
    let authRequests = 0;
    const provider = async () => {
      authRequests += 1;
      return gh;
    };
    // No pending yet: discard is a no-op and must not trigger auth.
    expect(await session.discardChanges(provider)).toEqual({ discarded: false, files: 0, summary: [] });
    expect(authRequests).toBe(0);
    const [staged, discarded] = await Promise.all([
      session.upsertPost(gh, { slug: "discard-race", title: "Discard race", body: "Body" }),
      session.discardChanges(provider, "my-site"),
    ]);
    expect(staged.status).toBe("staged");
    expect(discarded).toMatchObject({ discarded: true, files: 1, summary: [{ kind: "post", slug: "discard-race" }] });
    expect(authRequests).toBe(0);
    expect(session.hasPending).toBe(false);
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);
  });

  it("returns fresh lastRun from remote even while a pending change exists", async () => {
    const { gh, state } = createFakeGitHub();
    const session = new AgentSession();
    await session.upsertPost(gh, { slug: "pending-run", title: "Pending run", body: "Body" });
    state.runs.push({
      id: 999,
      status: "in_progress",
      conclusion: null,
      created_at: "2026-12-18T10:00:00Z",
      updated_at: "2026-12-18T10:01:00Z",
      html_url: "https://github.com/student/my-site/actions/runs/999",
      head_branch: "main",
      head_sha: state.head,
    });
    const snapshot = view(await session.getSite(gh, "my-site"));
    expect(snapshot.lastRun).toMatchObject({ id: 999, status: "in_progress" });
    expect(snapshot.pending).toEqual([{ kind: "post", action: "create", slug: "pending-run", title: "Pending run" }]);
  });

  it("filters get_site by kind, kind+slug and kinds with matching totals", async () => {
    const { gh, state } = createFakeGitHub();
    state.files.set(".site.json", JSON.stringify(testNotesManifest));
    const session = new AgentSession();
    const all = (await session.getSite(gh, "my-site")) as {
      posts: { slug: string; body?: string }[];
      projects: unknown[];
      notes: unknown[];
      total: number;
    };
    expect(all).toMatchObject({ total: 1, projects: [], notes: [] });
    expect(all.posts[0]?.slug).toBe("hello");

    const postsOnly = (await session.getSite(gh, "my-site", true, { kind: "post" })) as typeof all;
    expect(postsOnly.posts).toHaveLength(1);
    expect(postsOnly.projects).toEqual([]);
    expect(postsOnly.notes).toEqual([]);
    expect(postsOnly.total).toBe(1);

    const emptyProjects = (await session.getSite(gh, "my-site", true, { kinds: ["project", "note"] })) as typeof all;
    expect(emptyProjects).toMatchObject({ posts: [], projects: [], notes: [], total: 0 });

    const single = (await session.getSite(gh, "my-site", true, { kind: "post", slug: "hello" })) as typeof all;
    expect(single.total).toBe(1);
    expect(single.posts[0]).toMatchObject({ slug: "hello", body: "Hello body." });
    expect(single.projects).toEqual([]);
    expect(single.notes).toEqual([]);

    const meta = (await session.getSite(gh, "my-site", false, { kind: "post", slug: "hello" })) as typeof all;
    expect(meta.posts[0]).not.toHaveProperty("body");
    expect(meta.total).toBe(1);

    await expect(session.getSite(gh, "my-site", true, { slug: "hello" })).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      session.getSite(gh, "my-site", true, { kind: "post", kinds: ["post"] }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(session.getSite(gh, "my-site", true, { kinds: [] })).rejects.toMatchObject({ code: "invalid_input" });
    await expect(session.getSite(gh, "my-site", true, { kind: "post", slug: "missing" })).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(session.getSite(gh, "my-site", true, { kind: "note", slug: "missing" })).rejects.toMatchObject({
      code: "not_found",
    });
    const listing = new AgentSession();
    await expect(listing.getSite(gh)).resolves.toMatchObject({ sites: [{ repo: "my-site" }] });
    await expect(listing.getSite(gh, undefined, true, { slug: "hello" })).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      listing.getSite(gh, "   ", true, { kind: "post", kinds: ["post"] }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(listing.getSite(gh, undefined, true, { kinds: [] })).rejects.toMatchObject({ code: "invalid_input" });
  });

  it("filters the pending merged view by kind, kinds and single slug with totals", async () => {
    const { gh, state } = createFakeGitHub();
    state.files.set(".site.json", JSON.stringify(testNotesManifest));
    const session = new AgentSession();
    await session.upsertProject(gh, { site: "my-site", slug: "pending-project", title: "Pending project", order: 1, body: "Pending project body." });
    const fixedNow = new Date(Date.UTC(2026, 11, 18, 12, 0));
    const note = await session.upsertNote(
      gh,
      { site: "my-site", slug: "pending-note", date: "2026-12-18", body: "Pending note body." },
      fixedNow,
    );

    const projects = (await session.getSite(gh, "my-site", true, { kind: "project" })) as {
      posts: unknown[];
      projects: { slug: string; title: string }[];
      notes: unknown[];
      total: number;
    };
    expect(projects).toMatchObject({ posts: [], notes: [], total: 1 });
    expect(projects.projects[0]).toMatchObject({ slug: "pending-project", title: "Pending project" });

    const twoKinds = (await session.getSite(gh, "my-site", false, { kinds: ["project", "note"] })) as {
      posts: unknown[];
      projects: unknown[];
      notes: { slug: string; body?: string }[];
      total: number;
    };
    expect(twoKinds).toMatchObject({ posts: [], total: 2 });
    expect(twoKinds.projects).toHaveLength(1);
    expect(twoKinds.notes).toEqual([{ slug: "pending-note", date: "2026-12-18" }]);

    const single = (await session.getSite(gh, "my-site", true, { kind: "note", slug: "pending-note" })) as {
      posts: unknown[];
      projects: unknown[];
      notes: { slug: string; body: string }[];
      total: number;
    };
    expect(single.total).toBe(1);
    expect(single.notes[0]).toEqual({
      slug: note.note.slug,
      date: "2026-12-18",
      body: "Pending note body.",
    });
    const none = (await session.getSite(gh, "my-site", true, { kind: "post" })) as {
      posts: { slug: string }[];
      projects: unknown[];
      notes: unknown[];
      total: number;
    };
    expect(none).toMatchObject({ projects: [], notes: [], total: 1 });
    expect(none.posts).toEqual([expect.objectContaining({ slug: "hello" })]);
  });

  it("clears project start and end with empty strings while preserving other fields", async () => {
    const { gh, state } = createFakeGitHub();
    state.files.set(
      "src/content/projects/period.md",
      `---\ntitle: "Period project"\ncover: "/uploads/cover.png"\nlink: "https://example.com"\ndescription: "Keeps description"\norder: 3\nstart: 2025-01\nend: present\ncustomField: keep\n---\n\nBody stays.\n`,
    );
    const session = new AgentSession();
    const cleared = await session.upsertProject(gh, { site: "my-site", slug: "period", start: "", end: "" });
    expect(cleared.project).toMatchObject({
      slug: "period",
      title: "Period project",
      cover: "/uploads/cover.png",
      link: "https://example.com",
      description: "Keeps description",
      order: 3,
      body: "Body stays.",
      extra: { customField: "keep" },
    });
    expect(cleared.project).not.toHaveProperty("start");
    expect(cleared.project).not.toHaveProperty("end");
    const preview = await session.previewChanges(gh, "my-site");
    const entry = preview.changes.find((item) => item.kind === "project" && item.slug === "period");
    expect(entry?.content).not.toMatch(/^(start|end):/m);
    await session.publish(gh, "my-site");
    const stored = state.files.get("src/content/projects/period.md") ?? "";
    expect(stored).not.toMatch(/^(start|end):/m);
    expect(stored).toContain("customField: keep");
  });

  it("stages and publishes a new project with generated slug and validates fields", async () => {
    const { gh, state, calls } = createFakeGitHub();
    const session = new AgentSession();
    const created = await session.upsertProject(
      gh,
      {
        site: "my-site",
        title: "Live Project",
        description: "A project",
        cover: "/uploads/cover.png",
        link: "https://example.com/work",
        order: 2,
        start: "2026-01",
        end: "present",
        body: "## Process\n\n![First step](/uploads/step.png)\n\nA detailed project story.",
      },
      new Date(2026, 11, 18),
    );
    expect(created.project.slug).toMatch(/^project-20261218-[a-f0-9]{4}$/);
    expect(created.project).toMatchObject({
      title: "Live Project",
      description: "A project",
      cover: "/uploads/cover.png",
      link: "https://example.com/work",
      order: 2,
      start: "2026-01",
      end: "present",
      body: "## Process\n\n![First step](/uploads/step.png)\n\nA detailed project story.",
    });
    expect(created.pending).toEqual([
      { kind: "project", action: "create", slug: created.project.slug, title: "Live Project" },
    ]);
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);
    const checked = await session.validate(gh, "my-site");
    expect(checked).toMatchObject({ ok: true, errors: 0 });
    await session.publish(gh, "my-site");
    expect(state.files.get(`src/content/projects/${created.project.slug}.md`)).toContain("title: \"Live Project\"");
    expect(state.files.get(`src/content/projects/${created.project.slug}.md`)).toContain("end: present");
    expect(state.files.get(`src/content/projects/${created.project.slug}.md`)).toContain("## Process");
    expect(state.files.get(`src/content/projects/${created.project.slug}.md`)).toContain("![First step](/uploads/step.png)");

    const rejected = new AgentSession();
    await expect(
      rejected.upsertProject(gh, { site: "my-site", title: "Bad", link: "javascript:alert(1)" }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      rejected.upsertProject(gh, { site: "my-site", title: "Bad", start: "2026-13" }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      rejected.upsertProject(gh, { site: "my-site", title: "Bad", end: "someday" }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(rejected.hasPending).toBe(false);
  });

  it("partially updates a project and preserves extension fields", async () => {
    const { gh, state } = createFakeGitHub();
    state.files.set(
      "src/content/projects/existing.md",
      `---\ntitle: "Existing"\ncover: "/uploads/old.png"\nlink: "https://example.com/old"\ndescription: "Old description"\norder: 1\nstart: 2025-01\nend: present\ndraft: true\ncustomField: keep-me\n---\n\nProject body.\n`,
    );
    const session = new AgentSession();
    const updated = await session.upsertProject(gh, {
      site: "my-site",
      slug: "existing",
      title: "Existing updated",
      link: "",
    });
    expect(updated.project).toMatchObject({
      slug: "existing",
      title: "Existing updated",
      cover: "/uploads/old.png",
      link: "",
      description: "Old description",
      order: 1,
      start: "2025-01",
      end: "present",
      body: "Project body.",
      extra: { draft: true, customField: "keep-me" },
    });
    expect(updated.pending).toEqual([
      { kind: "project", action: "update", slug: "existing", title: "Existing updated" },
    ]);
    await session.publish(gh, "my-site");
    const raw = state.files.get("src/content/projects/existing.md") ?? "";
    expect(raw).toContain('title: "Existing updated"');
    expect(raw).toContain("draft: true");
    expect(raw).toContain("customField: keep-me");
    expect(raw).toMatch(/^title:/gm);
    expect(raw.match(/^title:/gm)).toHaveLength(1);
    expect(raw).toContain("Project body.");
    const rebody = await session.upsertProject(gh, {
      site: "my-site",
      slug: "existing",
      body: "## Updated\n\nNew process notes.",
    });
    expect(rebody.project.body).toBe("## Updated\n\nNew process notes.");
    await session.publish(gh, "my-site");
    expect(state.files.get("src/content/projects/existing.md")).toContain("## Updated");
  });

  it("rejects upsert_note on a theme without notes and accepts no forbidden fields", async () => {
    const { gh, state, calls } = createFakeGitHub();
    const session = new AgentSession();
    await expect(
      session.upsertNote(gh, { site: "my-site", date: "2026-12-18", body: "Note" }),
    ).rejects.toMatchObject({ code: "unsupported_capability" });
    expect(session.hasPending).toBe(false);

    state.files.set(".site.json", JSON.stringify(testNotesManifest));
    for (const field of ["tags", "title", "summary", "description", "cover"]) {
      await expect(
        session.upsertNote(gh, {
          site: "my-site",
          date: "2026-12-18",
          body: "Note",
          [field]: "not allowed",
        } as never),
      ).rejects.toMatchObject({
        code: "invalid_input",
        details: { issues: [expect.objectContaining({ code: "field_unsupported", path: expect.stringContaining(`#${field}`) })] },
      });
    }
    await expect(
      session.upsertNote(gh, { site: "my-site", date: "2026-02-30", body: "Note" }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      session.upsertNote(gh, { site: "my-site", date: "2026-12-18", body: "  " }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(session.hasPending).toBe(false);
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);
  });

  it("stages, updates and publishes notes with generated slugs and only date/body", async () => {
    const { gh, state } = createFakeGitHub();
    state.files.set(".site.json", JSON.stringify(testNotesManifest));
    const session = new AgentSession();
    const fixedNow = new Date(Date.UTC(2026, 11, 18, 10, 30));
    const created = await session.upsertNote(
      gh,
      { site: "my-site", date: "2026-12-18", body: "First note body." },
      fixedNow,
    );
    expect(created.note).toEqual({ slug: "20261218-1030", date: "2026-12-18", body: "First note body." });
    expect(created.pending).toEqual([
      { kind: "note", action: "create", slug: "20261218-1030", date: "2026-12-18" },
    ]);
    expect((await session.validate(gh, "my-site")).ok).toBe(true);
    await session.publish(gh, "my-site");
    const stored = state.files.get("src/content/notes/20261218-1030.md") ?? "";
    expect(stored).toContain("date: 2026-12-18");
    expect(stored).toContain("First note body.");
    expect(stored).not.toContain("tags");

    const updated = await session.upsertNote(gh, {
      site: "my-site",
      slug: "20261218-1030",
      body: "Updated note body.",
    });
    expect(updated.note).toEqual({ slug: "20261218-1030", date: "2026-12-18", body: "Updated note body." });
    expect(updated.pending).toEqual([
      { kind: "note", action: "update", slug: "20261218-1030", date: "2026-12-18" },
    ]);
    await session.publish(gh, "my-site");
    const after = state.files.get("src/content/notes/20261218-1030.md") ?? "";
    expect(after).toContain("date: 2026-12-18");
    expect(after).toContain("Updated note body.");
  });

  it("generates -2/-3 collision slugs for new notes and preserves body on date-only update", async () => {
    const { gh, state } = createFakeGitHub();
    state.files.set(".site.json", JSON.stringify(testNotesManifest));
    const base = `---\ndate: 2026-12-18\n---\n\nExisting note.\n`;
    state.files.set("src/content/notes/20261218-1030.md", base);
    state.files.set("src/content/notes/20261218-1030-2.md", base);
    const session = new AgentSession();
    const fixedNow = new Date(Date.UTC(2026, 11, 18, 10, 30));
    const created = await session.upsertNote(gh, { site: "my-site", date: "2026-12-18", body: "New colliding note." }, fixedNow);
    expect(created.note).toEqual({ slug: "20261218-1030-3", date: "2026-12-18", body: "New colliding note." });
    await session.publish(gh, "my-site");
    expect(state.files.has("src/content/notes/20261218-1030-3.md")).toBe(true);

    const updated = await session.upsertNote(gh, {
      site: "my-site",
      slug: "20261218-1030-3",
      date: "2026-12-19",
    });
    expect(updated.note).toEqual({
      slug: "20261218-1030-3",
      date: "2026-12-19",
      body: "New colliding note.",
    });
    expect(updated.pending).toEqual([
      { kind: "note", action: "update", slug: "20261218-1030-3", date: "2026-12-19" },
    ]);
    await session.publish(gh, "my-site");
    const stored = state.files.get("src/content/notes/20261218-1030-3.md") ?? "";
    expect(stored).toContain("date: 2026-12-19");
    expect(stored).toContain("New colliding note.");
  });

  it("returns deterministic preview_changes matching what publish writes", async () => {
    const { gh, state, calls } = createFakeGitHub();
    state.files.set(".site.json", JSON.stringify(testNotesManifest));
    const session = new AgentSession();
    let authCalls = 0;
    const empty = await session.previewChanges(async () => {
      authCalls += 1;
      return gh;
    });
    expect(empty).toMatchObject({ site: null, pending: [], changes: [], total: 0 });
    expect(authCalls).toBe(0);

    const fixedNow = new Date(Date.UTC(2026, 11, 18, 11, 0));
    await session.upsertPost(gh, {
      site: "my-site",
      slug: "new-post",
      title: "New post",
      published: "2026-12-18",
      body: "New body",
      tags: ["a"],
    });
    await session.upsertPost(gh, { site: "my-site", slug: "hello", title: "Hello edited" });
    const project = await session.upsertProject(gh, { site: "my-site", title: "Preview project", order: 1, body: "Preview project body." });
    const note = await session.upsertNote(gh, { site: "my-site", date: "2026-12-18", body: "Preview note" }, fixedNow);
    await session.updateProfile(gh, { site: "my-site", tagline: "Preview tagline" });
    await session.updateOptions(gh, { site: "my-site", patch: { lang: "en" } });

    const preview = await session.previewChanges(gh, "my-site");
    expect(preview.site).toBe("student/my-site");
    expect(Array.isArray(preview.changes)).toBe(true);
    expect(preview.total).toBe(preview.changes.length);
    expect(preview.changes.map((entry) => `${entry.kind}:${entry.slug ?? ""}:${entry.action}`)).toEqual([
      "post:hello:update",
      "post:new-post:create",
      `project:${project.project.slug}:create`,
      `note:${note.note.slug}:create`,
      "profile::update",
      "site::update",
      "agentGuide::create",
    ]);
    const newPost = preview.changes.find((entry) => entry.kind === "post" && entry.slug === "new-post");
    expect(newPost).toMatchObject({ action: "create", title: "New post" });
    expect(newPost?.fields).toEqual(expect.arrayContaining([{ field: "title", before: null, after: "New post" }]));
    expect(newPost?.content).toContain("New body");
    const updatedPost = preview.changes.find((entry) => entry.kind === "post" && entry.slug === "hello");
    expect(updatedPost?.fields).toContainEqual({ field: "title", before: "Hello", after: "Hello edited" });
    expect(updatedPost?.fields?.some((field) => field.field === "body")).toBe(false);
    const siteEntry = preview.changes.find((entry) => entry.kind === "site");
    expect(siteEntry?.fields).toContainEqual({ field: "lang", before: "zh_CN", after: "en" });
    const guide = preview.changes.find((entry) => entry.kind === "agentGuide");
    expect(guide).toMatchObject({ action: "create" });
    expect(guide?.content).toContain("<!-- colophon:agents-guide:start -->");
    expect(preview.pending).toContainEqual({ kind: "agentGuide", action: "create" });
    expect(JSON.stringify(preview)).not.toContain('"dir"');

    const again = await session.previewChanges(gh, "my-site");
    expect(again).toEqual(preview);
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);

    await session.publish(gh, "my-site");
    for (const entry of preview.changes) {
      if (entry.kind === "post" && entry.slug) {
        expect(state.files.get(`src/content/posts/${entry.slug}.md`)).toBe(entry.content);
      } else if (entry.kind === "project" && entry.slug) {
        expect(state.files.get(`src/content/projects/${entry.slug}.md`)).toBe(entry.content);
      } else if (entry.kind === "note" && entry.slug) {
        expect(state.files.get(`src/content/notes/${entry.slug}.md`)).toBe(entry.content);
      } else if (entry.kind === "profile") {
        expect(state.files.get("src/data/profile.json")).toBe(entry.content);
      } else if (entry.kind === "site") {
        expect(state.files.get("src/data/site.json")).toBe(entry.content);
      } else if (entry.kind === "agentGuide") {
        expect(state.files.get("AGENTS.md")).toBe(entry.content);
      }
    }
  });

  it("updates an existing custom AGENTS guide and previews the exact preserved file", async () => {
    const { gh, state } = createFakeGitHub();
    const custom = [
      "# My project handbook",
      "",
      "Keep this intro.",
      "",
      "<!-- colophon:agents-guide:start -->",
      "outdated guide block",
      "<!-- colophon:agents-guide:end -->",
      "",
      "Keep this footer.",
      "",
    ].join("\n");
    state.files.set("AGENTS.md", custom);
    const session = new AgentSession();
    await session.upsertPost(gh, { site: "my-site", slug: "guide-update", title: "Guide update", body: "Body." });
    const preview = await session.previewChanges(gh, "my-site");
    const guide = preview.changes.find((entry) => entry.kind === "agentGuide");
    expect(guide).toMatchObject({ kind: "agentGuide", action: "update" });
    expect(preview.pending).toContainEqual({ kind: "agentGuide", action: "update" });
    expect(guide?.fields).toEqual([
      {
        field: "AGENTS.md",
        before: custom,
        after: guide?.content,
      },
    ]);
    expect(guide?.content).toContain("Keep this intro.");
    expect(guide?.content).toContain("Keep this footer.");
    expect(guide?.content).toContain("upsert_project");
    expect(guide?.content).not.toContain("outdated guide block");
    const published = await session.publish(gh, "my-site");
    expect(published.summary).toContainEqual({ kind: "agentGuide", action: "update" });
    expect(state.files.get("AGENTS.md")).toBe(guide?.content);
    expect(state.files.get("AGENTS.md")).toContain("Keep this footer.");
  });

  it("previews mixed create/delete changes with before/after fields and deterministic order", async () => {
    const { gh } = createFakeGitHub();
    const session = new AgentSession();
    await session.upsertPost(gh, { site: "my-site", slug: "hello", title: "Hello edited" });
    await session.upsertPost(gh, {
      site: "my-site",
      slug: "new-post",
      title: "New post",
      published: "2026-12-18",
      body: "New body",
    });
    const internal = session as unknown as { pending: PendingSession | null };
    const pending = internal.pending;
    expect(pending).not.toBeNull();
    if (!pending) return;
    const deletePath = "src/content/posts/hello.md";
    pending.changes.set(deletePath, { path: deletePath, content: null });
    pending.effective = {
      ...pending.effective,
      posts: pending.effective.posts.filter((post) => post.slug !== "hello"),
    };
    const preview = await session.previewChanges(gh, "my-site");
    expect(preview.changes.map((entry) => `${entry.kind}:${entry.slug ?? ""}:${entry.action}`)).toEqual([
      "post:hello:delete",
      "post:new-post:create",
      "agentGuide::create",
    ]);
    const deleted = preview.changes.find((entry) => entry.kind === "post" && entry.slug === "hello");
    expect(deleted).toMatchObject({
      kind: "post",
      action: "delete",
      slug: "hello",
      title: "Hello",
      content: null,
    });
    expect(deleted?.fields).toEqual(
      expect.arrayContaining([
        { field: "title", before: "Hello", after: null },
        { field: "body", before: "Hello body.", after: null },
        { field: "tags", before: ["start"], after: null },
      ]),
    );
    expect(preview.pending).toContainEqual({
      kind: "post",
      action: "delete",
      slug: "hello",
      title: "Hello",
    });
    expect(preview.changes.find((entry) => entry.kind === "post" && entry.slug === "new-post")?.fields).toEqual(
      expect.arrayContaining([{ field: "title", before: null, after: "New post" }]),
    );
  });

  it("stages images with validation, readable dedupe names, metadata preview and one-commit publish", async () => {
    const PNG_12 = "iVBORw0KGgoAAAAN";
    const fake = createFakeGitHub();
    const { gh, state } = fake;
    state.files.set("public/uploads/我的-图片-2026-12-18.png", "existing");
    const session = new AgentSession();
    const first = await session.uploadImage(gh, {
      site: "my-site",
      name: "photo.png",
      base64: PNG_12,
      title: "我的 图片",
      date: "2026-12-18",
    });
    expect(first).toMatchObject({
      status: "staged",
      image: {
        name: "我的-图片-2026-12-18-2.png",
        path: "/uploads/我的-图片-2026-12-18-2.png",
        bytes: 12,
      },
    });
    const second = await session.uploadImage(gh, {
      site: "my-site",
      name: "photo.png",
      base64: PNG_12,
      title: "我的 图片",
      date: "2026-12-18",
    });
    expect(second).toMatchObject({
      image: { name: "我的-图片-2026-12-18-3.png", path: "/uploads/我的-图片-2026-12-18-3.png" },
    });
    const preview = await session.previewChanges(gh, "my-site");
    const images = preview.changes.filter((entry) => entry.kind === "image");
    expect(images).toHaveLength(2);
    expect(images[0]).toMatchObject({
      kind: "image",
      action: "create",
      name: "我的-图片-2026-12-18-2.png",
      sitePath: "/uploads/我的-图片-2026-12-18-2.png",
      bytes: 12,
      fields: [
        {
          field: "file",
          before: null,
          after: {
            name: "我的-图片-2026-12-18-2.png",
            sitePath: "/uploads/我的-图片-2026-12-18-2.png",
            bytes: 12,
          },
        },
      ],
    });
    expect(JSON.stringify(preview)).not.toContain(PNG_12);
    expect(await session.validate(gh, "my-site")).toMatchObject({ ok: true, errors: 0, warnings: 0 });
    const published = await session.publish(gh, "my-site");
    expect(published.status).toBe("committed");
    expect(published.files).toBe(3);
    expect(published.summary).toContainEqual({ kind: "agentGuide", action: "create" });
    expect(published.summary.filter((entry) => entry.kind === "image")).toHaveLength(2);
    expect(state.files.has("public/uploads/我的-图片-2026-12-18-2.png")).toBe(true);
    expect(state.files.has("public/uploads/我的-图片-2026-12-18-3.png")).toBe(true);
    expect(JSON.stringify(published)).not.toContain(PNG_12);
    // 发布后远端 uploads 已包含本次与既有图片，继续上传必须取下一个序号
    const third = await session.uploadImage(gh, {
      site: "my-site",
      name: "photo.png",
      base64: PNG_12,
      title: "我的 图片",
      date: "2026-12-18",
    });
    expect(third).toMatchObject({ image: { name: "我的-图片-2026-12-18-4.png" } });
    expect((await session.discardChanges(gh, "my-site")).discarded).toBe(true);
  });

  it("rejects invalid image payloads before touching GitHub or leaving pending state", async () => {
    const PNG_12 = "iVBORw0KGgoAAAAN";
    const JPG_4 = Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString("base64");
    const fake = createFakeGitHub();
    const session = new AgentSession();
    const cases = [
      { name: "x.svg", base64: PNG_12 },
      { name: "x.png", base64: "iVBORw0K" },
      { name: "x.png", base64: "!!!!" },
      { name: "jpg", base64: JPG_4 },
      { name: ".png", base64: PNG_12 },
      { name: "x.png", base64: PNG_12, date: "2026-02-30" },
      { name: "x.png", base64: PNG_12, date: "" },
      { name: "x.png", base64: PNG_12, date: " 2026-12-18 " },
      { name: "x.png", base64: PNG_12, title: 42 as never },
    ];
    for (const input of cases) {
      await expect(session.uploadImage(fake.gh, { site: "my-site", ...input })).rejects.toMatchObject({
        code: "invalid_input",
      });
    }
    expect(fake.calls.filter((call) => call.method === "PATCH")).toHaveLength(0);
    expect(fake.state.head).toBe("head1");
    expect(await session.validate(fake.gh, "my-site")).toMatchObject({ ok: true, pending: [] });
  });

  it("publishes upload images whose title has consecutive dots and keeps error wording current", async () => {
    const PNG_12 = "iVBORw0KGgoAAAAN";
    const fake = createFakeGitHub();
    const session = new AgentSession();
    await expect(session.publish(fake.gh, "my-site")).rejects.toMatchObject({
      code: "invalid_input",
      message: expect.stringContaining("upload_image"),
    });
    await expect(session.publish(fake.gh, "my-site")).rejects.toMatchObject({
      code: "invalid_input",
      message: expect.stringContaining("delete_content"),
    });
    const uploaded = await session.uploadImage(fake.gh, {
      site: "my-site",
      name: "photo.png",
      base64: PNG_12,
      title: "v1..0",
      date: "2026-12-18",
    });
    expect(uploaded).toMatchObject({ image: { name: "v1-0-2026-12-18.png", path: "/uploads/v1-0-2026-12-18.png" } });
    const imageName = (await session.previewChanges(fake.gh, "my-site")).changes.find((entry) => entry.kind === "image")?.name;
    expect(imageName).toBe("v1-0-2026-12-18.png");
    expect(imageName).not.toContain("..");
    const published = await session.publish(fake.gh, "my-site");
    expect(published.status).toBe("committed");
    expect(fake.state.files.has("public/uploads/v1-0-2026-12-18.png")).toBe(true);
    expect([...fake.state.files.keys()].some((path) => path.includes(".."))).toBe(false);
  });

  it("keeps a staged deletion on remote conflict and rejects malformed slugs before network reads", async () => {
    const fake = createFakeGitHub();
    const { gh, state } = fake;
    const deleter = new AgentSession();
    const malformed = new AgentSession();
    const callsBefore = fake.calls.length;
    await expect(
      malformed.deleteContent(gh, { site: "my-site", kind: "post", slug: "Not A Slug" }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(fake.calls.length).toBe(callsBefore);

    await deleter.deleteContent(gh, { site: "my-site", kind: "post", slug: "hello" });
    const other = new AgentSession();
    await other.updateProfile(gh, { site: "my-site", tagline: "Remote profile move" });
    await other.publish(gh, "my-site");
    const movedHead = state.head;
    await expect(deleter.publish(gh, "my-site")).rejects.toMatchObject({ code: "commit_conflict" });
    expect(state.head).toBe(movedHead);
    expect(state.files.has("src/content/posts/hello.md")).toBe(true);
    const preview = await deleter.previewChanges(gh, "my-site");
    expect(preview.changes).toEqual([
      expect.objectContaining({ kind: "post", action: "delete", slug: "hello", content: null }),
    ]);
    expect((await deleter.previewChanges(gh, "my-site")).changes).toEqual(preview.changes);
    await expect(deleter.validate(gh, "my-site")).rejects.toMatchObject({ code: "commit_conflict" });
    expect((await deleter.discardChanges(gh, "my-site")).discarded).toBe(true);
    expect(await deleter.validate(gh, "my-site")).toMatchObject({ ok: true, pending: [] });
  });

  it("keeps staged images after a remote commit conflict and discards them cleanly", async () => {
    const PNG_12 = "iVBORw0KGgoAAAAN";
    const fake = createFakeGitHub();
    const { gh, state } = fake;
    const uploader = new AgentSession();
    const other = new AgentSession();
    await uploader.uploadImage(gh, {
      site: "my-site",
      name: "photo.png",
      base64: PNG_12,
      title: "Conflict",
      date: "2026-12-18",
    });
    await other.upsertPost(gh, {
      site: "my-site",
      slug: "remote-move",
      title: "Remote move",
      published: "2026-12-18",
      body: "Remote commit.",
    });
    await other.publish(gh, "my-site");
    const movedHead = state.head;
    await expect(uploader.publish(gh, "my-site")).rejects.toMatchObject({ code: "commit_conflict" });
    expect(state.head).toBe(movedHead);
    expect(state.files.has("public/uploads/Conflict-2026-12-18.png")).toBe(false);
    const preview = await uploader.previewChanges(gh, "my-site");
    expect(preview.changes).toEqual([
      expect.objectContaining({ kind: "image", action: "create", name: "Conflict-2026-12-18.png" }),
    ]);
    expect(JSON.stringify(preview)).not.toContain(PNG_12);
    const discarded = await uploader.discardChanges(gh, "my-site");
    expect(discarded).toMatchObject({ discarded: true, files: 1, summary: [{ kind: "image", action: "create" }] });
    expect(await uploader.validate(gh, "my-site")).toMatchObject({ ok: true, pending: [] });
  });

  it("stages, previews and publishes guarded content deletions for posts, projects and notes", async () => {
    const fake = createFakeGitHub();
    const { gh, state } = fake;
    const session = new AgentSession();
    const beforeHead = state.head;
    const postDelete = await session.deleteContent(gh, { site: "my-site", kind: "post", slug: "hello" });
    expect(postDelete).toMatchObject({
      status: "staged",
      kind: "post",
      slug: "hello",
      action: "delete",
      title: "Hello",
      pending: [{ kind: "post", action: "delete", slug: "hello", title: "Hello" }],
    });
    const preview = await session.previewChanges(gh, "my-site");
    const deleted = preview.changes.find((entry) => entry.kind === "post");
    expect(deleted).toMatchObject({
      action: "delete",
      slug: "hello",
      content: null,
      fields: expect.arrayContaining([
        { field: "title", before: "Hello", after: null },
        { field: "body", before: "Hello body.", after: null },
        { field: "tags", before: ["start"], after: null },
      ]),
    });
    expect(await session.validate(gh, "my-site")).toMatchObject({ ok: true });
    expect(view(await session.getSite(gh, "my-site", true, { kind: "post" })).posts).toEqual([]);
    const published = await session.publish(gh, "my-site");
    expect(published.status).toBe("committed");
    expect(published.files).toBe(2);
    expect(published.summary).toContainEqual({ kind: "post", action: "delete", slug: "hello", title: "Hello" });
    expect(published.summary).toContainEqual({ kind: "agentGuide", action: "create" });
    expect(state.head).not.toBe(beforeHead);
    expect(state.files.has("src/content/posts/hello.md")).toBe(false);
    expect(await session.validate(gh, "my-site")).toMatchObject({ ok: true, pending: [] });

    // 主题不支持小笺时受控拒绝且不留暂存
    const baseSession = new AgentSession();
    await expect(
      baseSession.deleteContent(gh, { site: "my-site", kind: "note", slug: "memo" }),
    ).rejects.toMatchObject({ code: "unsupported_capability" });
    expect(await baseSession.validate(gh, "my-site")).toMatchObject({ ok: true, pending: [] });

    // 在启用 notes 的主题下，新建并发布作品/小笺后再受控删除
    state.files.set(".site.json", JSON.stringify(testNotesManifest));
    state.files.set("public/uploads/keep.png", "keep");
    const media = new AgentSession();
    await media.upsertProject(gh, { site: "my-site", slug: "temp-project", title: "Temp project", body: "Temporary project body." });
    await media.publish(gh, "my-site");
    const projectDelete = await media.deleteContent(gh, { site: "my-site", kind: "project", slug: "temp-project" });
    expect(projectDelete).toMatchObject({ status: "staged", kind: "project", action: "delete", title: "Temp project" });
    expect((await media.previewChanges(gh, "my-site")).changes[0]).toMatchObject({
      kind: "project",
      action: "delete",
      slug: "temp-project",
      content: null,
      fields: expect.arrayContaining([{ field: "title", before: "Temp project", after: null }]),
    });
    expect((await media.publish(gh, "my-site")).summary).toContainEqual({
      kind: "project",
      action: "delete",
      slug: "temp-project",
      title: "Temp project",
    });
    expect(state.files.has("src/content/projects/temp-project.md")).toBe(false);

    await media.upsertNote(gh, { site: "my-site", slug: "temp-note", date: "2026-12-18", body: "Temporary note." });
    await media.publish(gh, "my-site");
    const noteDelete = await media.deleteContent(gh, { site: "my-site", kind: "note", slug: "temp-note" });
    expect(noteDelete).toMatchObject({ status: "staged", kind: "note", action: "delete", date: "2026-12-18" });
    expect((await media.previewChanges(gh, "my-site")).changes[0]).toMatchObject({
      kind: "note",
      action: "delete",
      slug: "temp-note",
      content: null,
      fields: expect.arrayContaining([{ field: "body", before: "Temporary note.", after: null }]),
    });
    await media.publish(gh, "my-site");
    expect(state.files.has("src/content/notes/temp-note.md")).toBe(false);
    expect(state.files.has("public/uploads/keep.png")).toBe(true);
  });

  it("cancels unpublished staged creations and validates deletion targets without touching GitHub", async () => {
    const fake = createFakeGitHub();
    const { gh, state } = fake;
    const session = new AgentSession();
    await expect(
      session.deleteContent(gh, { site: "my-site", kind: "post", slug: "" }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      session.deleteContent(gh, { site: "my-site", kind: "post", slug: "missing" }),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(
      session.deleteContent(gh, { site: "my-site", kind: "term" as never, slug: "x" }),
    ).rejects.toMatchObject({ code: "invalid_input" });

    await session.upsertPost(gh, { site: "my-site", slug: "draft-post", title: "Draft", body: "Draft body" });
    const cancelled = await session.deleteContent(gh, { site: "my-site", kind: "post", slug: "draft-post" });
    expect(cancelled).toMatchObject({ status: "unstaged", kind: "post", slug: "draft-post", pending: [] });
    expect(await session.validate(gh, "my-site")).toMatchObject({ ok: true, pending: [] });

    // 忽略不存在目标时保留已有暂存改动
    await session.upsertPost(gh, { site: "my-site", slug: "draft-post", title: "Draft", body: "Draft body" });
    await expect(
      session.deleteContent(gh, { site: "my-site", kind: "project", slug: "missing-project" }),
    ).rejects.toMatchObject({ code: "not_found" });
    expect((await session.validate(gh, "my-site")).pending).toHaveLength(1);

    // 已发布内容暂存删除后再放弃，远端不变
    const discardSession = new AgentSession();
    await discardSession.deleteContent(gh, { site: "my-site", kind: "post", slug: "hello" });
    const discarded = await discardSession.discardChanges(gh, "my-site");
    expect(discarded).toMatchObject({ discarded: true, files: 1, summary: [{ kind: "post", action: "delete" }] });
    expect(state.files.has("src/content/posts/hello.md")).toBe(true);
    expect(state.head).toBe("head1");
    expect(fake.calls.filter((call) => call.method === "PATCH")).toHaveLength(0);
  });

  it("switches themes with commit details, preserves content and rejects pending or remote-conflicted switches", async () => {
    const fake = createFakeGitHub();
    const { gh, state } = fake;
    state.files.set("src/content/spec/about.md", "# About\n\nCustom about.");
    state.files.set("public/uploads/keep.png", "kept-image");
    state.files.set("src/content/notes/memo.md", "---\ndate: 2026-12-18\n---\n\nKeep this note.");
    state.files.set("src/components/fuwari/Badge.astro", "<span>old fuwari</span>\n");
    const session = new AgentSession();
    const switched = await session.setTheme(gh, config, { site: "my-site", theme: "sphere" });
    expect(switched).toMatchObject({
      status: "switched",
      site: "student/my-site",
      url: "https://student.github.io/my-site/",
      previousTheme: { id: "fuwari", name: "Fuwari" },
      theme: { id: "sphere", name: "Sphere", supportsNotes: true },
      previousSha: "head1",
      pending: [],
    });
    expect(switched.commitSha).toMatch(/^commit\d+$/);
    expect(switched.files).toBeGreaterThan(0);
    expect(JSON.parse(state.files.get(".site.json")!) as { id?: string }).toMatchObject({ id: "sphere" });
    expect(state.files.get("src/content/posts/hello.md")).toContain('title: "Hello"');
    expect(state.files.get("src/content/spec/about.md")).toContain("Custom about.");
    expect(state.files.get("public/uploads/keep.png")).toBe("kept-image");
    expect(state.files.get("src/content/notes/memo.md")).toContain("Keep this note.");
    expect(state.files.get("src/data/profile.json")).toContain("Demo");
    expect(state.files.get("src/data/site.json")).toContain('"zh_CN"');
    expect(state.files.has("src/components/sphere/Badge.astro")).toBe(true);
    expect(state.files.has("src/components/fuwari/Badge.astro")).toBe(false);
    expect(state.files.get("AGENTS.md")).toContain("src/content/notes/*.md");
    expect((await session.discardChanges(gh, "my-site")).discarded).toBe(false);
    expect((await session.getSite(gh, "my-site") as { site: { theme: { id: string } } }).site.theme.id).toBe("sphere");

    const cactus = await session.setTheme(gh, config, { site: "my-site", theme: "cactus" });
    expect(cactus).toMatchObject({
      status: "switched",
      previousTheme: { id: "sphere" },
      theme: { id: "cactus", supportsNotes: true },
      pending: [],
    });
    expect(state.files.has("src/components/cactus/Badge.astro")).toBe(true);
    expect(state.files.has("src/components/sphere/Badge.astro")).toBe(false);
    expect(state.files.get("src/content/notes/memo.md")).toContain("Keep this note.");
    expect(state.files.get("public/uploads/keep.png")).toBe("kept-image");
    expect(state.files.get("src/content/spec/about.md")).toContain("Custom about.");

    const backToFuwari = await session.setTheme(gh, config, { site: "my-site", theme: "fuwari" });
    expect(backToFuwari).toMatchObject({
      status: "switched",
      previousTheme: { id: "cactus" },
      theme: { id: "fuwari" },
      pending: [],
    });
    expect(state.files.has("src/components/fuwari/Badge.astro")).toBe(true);
    expect(state.files.has("src/components/cactus/Badge.astro")).toBe(false);
    expect(state.files.get("src/content/notes/memo.md")).toContain("Keep this note.");
    expect((await session.validate(gh, "my-site")).ok).toBe(true);

    await session.upsertPost(gh, { site: "my-site", slug: "staged-theme-post", title: "Staged", body: "Staged body." });
    const headBefore = state.head;
    const patchesBefore = fake.calls.filter((call) => call.method === "PATCH").length;
    await expect(session.setTheme(gh, config, { site: "my-site", theme: "cactus" })).rejects.toMatchObject({
      code: "invalid_input",
      message: expect.stringContaining("暂存"),
    });
    expect(state.head).toBe(headBefore);
    expect(fake.calls.filter((call) => call.method === "PATCH").length).toBe(patchesBefore);
    expect((await session.validate(gh, "my-site")).pending).toHaveLength(1);
    await session.discardChanges(gh, "my-site");

    await expect(session.setTheme(gh, config, { site: "my-site", theme: "missing-theme" })).rejects.toMatchObject({
      code: "template_unavailable",
    });
    expect(state.head).toBe(headBefore);

    const conflictFake = createFakeGitHub();
    const originalRequest = conflictFake.gh.request.bind(conflictFake.gh);
    let headReads = 0;
    (conflictFake.gh as unknown as { request: typeof conflictFake.gh.request }).request = (async (
      ...args: Parameters<typeof conflictFake.gh.request>
    ) => {
      const result = await originalRequest(...args);
      if (args[1] === "/repos/student/my-site/git/ref/heads/main") {
        headReads += 1;
        if (headReads === 1) conflictFake.state.head = "remote-moved";
      }
      return result;
    }) as typeof conflictFake.gh.request;
    const conflicting = new AgentSession();
    await expect(
      conflicting.setTheme(conflictFake.gh, config, { site: "my-site", theme: "cactus" }),
    ).rejects.toMatchObject({ code: "commit_conflict" });
    expect(conflictFake.state.files.get(".site.json")).toBe(JSON.stringify(testManifest));
    expect(conflictFake.calls.some((call) => call.method === "PATCH")).toBe(false);
    expect(conflictFake.state.head).toBe("remote-moved");
  });

  it("pins set_theme manifest to the fresh HEAD after a concurrent remote theme switch", async () => {
    const fake = createFakeGitHub();
    const originalRequest = fake.gh.request.bind(fake.gh);
    let raced = false;
    const manifestRequests: string[] = [];
    (fake.gh as unknown as { request: typeof fake.gh.request }).request = (async (
      ...args: Parameters<typeof fake.gh.request>
    ) => {
      if (args[1]?.includes("/contents/.site.json")) manifestRequests.push(args[1]);
      if (args[0] === "GET" && args[1] === "/repos/student/my-site/git/commits/head2") {
        return { sha: "head2", tree: { sha: "tree0" } } as never;
      }
      const result = await originalRequest(...args);
      if (!raced && args[0] === "GET" && args[1] === "/repos/student/my-site/contents/.site.json") {
        raced = true;
        fake.state.head = "head2";
        fake.state.files.set(".site.json", JSON.stringify(testCactusManifest));
        fake.state.files.set("src/components/cactus/Badge.astro", "<span>cactus</span>\n");
      }
      return result;
    }) as typeof fake.gh.request;
    const session = new AgentSession();
    const switched = await session.setTheme(fake.gh, config, { site: "my-site", theme: "fuwari" });
    expect(raced).toBe(true);
    expect(switched.previousTheme).toEqual({ id: "cactus", name: "Astro Cactus" });
    expect(switched.theme.id).toBe("fuwari");
    expect(switched.previousSha).toBe("head2");
    expect(switched.pending).toEqual([]);
    expect(JSON.parse(fake.state.files.get(".site.json")!) as { id?: string }).toMatchObject({ id: "fuwari" });
    expect(fake.state.files.has("src/components/fuwari/Badge.astro")).toBe(true);
    expect(fake.state.files.has("src/components/cactus/Badge.astro")).toBe(false);
    expect(manifestRequests).toContain("/repos/student/my-site/contents/.site.json?ref=head2");
    expect(manifestRequests).toContain("/repos/student/my-site/contents/.site.json?ref=commit1");
    expect(fake.calls.some((call) => call.method === "GET" && call.path === "/repos/student/my-site/contents/.site.json")).toBe(true);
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
