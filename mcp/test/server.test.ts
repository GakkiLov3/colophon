import { beforeEach, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { AuthError } from "../src/auth";
import { SERVER_VERSION } from "../src/config";
import { createColophonServer } from "../src/server";
import { createFakeGitHub } from "./fake-github";

const config = {
  skeleton: { owner: "GakkiLov3", repo: "colophon-template" },
  themes: { owner: "GakkiLov3", repo: "colophon-themes" },
};

async function connect(server: ReturnType<typeof createColophonServer>) {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "colophon-test", version: "0.0.0" });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  return {
    client,
    close: async () => {
      await client.close();
      await server.close();
    },
  };
}

async function call(
  client: Client,
  name: string,
  args: Record<string, unknown> = {},
): Promise<{ text: string; body: Record<string, any>; isError: boolean }> {
  const result = await client.callTool({ name, arguments: args });
  const first = ((result as { content?: unknown[] }).content ?? [])[0] as { type?: string; text?: string } | undefined;
  const text = first && first.type === "text" && typeof first.text === "string" ? first.text : "";
  let body: Record<string, any> = {};
  try {
    body = JSON.parse(text) as Record<string, any>;
  } catch {
    body = {};
  }
  return { text, body, isError: Boolean(result.isError) };
}

describe("Colophon MCP server over stdio protocol (in-memory transport)", () => {
  let fake: ReturnType<typeof createFakeGitHub>;
  let server: ReturnType<typeof createColophonServer>;
  let client: Client;
  let close: () => Promise<void>;

  beforeEach(async () => {
    fake = createFakeGitHub();
    server = createColophonServer({ getGitHub: async () => fake.gh, config });
    const connected = await connect(server);
    client = connected.client;
    close = connected.close;
  });

  it("registers the coarse 0.5 tool surface and read-only tools", async () => {
    const tools = await client.listTools();
    expect(tools.tools.map((tool) => tool.name).sort()).toEqual(
      [
        "create_site",
        "delete_content",
        "delete_tag",
        "discard_changes",
        "get_site",
        "get_status",
        "list_templates",
        "preview_changes",
        "publish",
        "rename_tag",
        "set_theme",
        "update_options",
        "update_profile",
        "upload_image",
        "upsert_note",
        "upsert_post",
        "upsert_project",
        "validate",
      ].sort(),
    );
    const read = tools.tools.find((tool) => tool.name === "get_site");
    expect(read?.annotations?.readOnlyHint).toBe(true);
    const preview = tools.tools.find((tool) => tool.name === "preview_changes");
    expect(preview?.annotations?.readOnlyHint).toBe(true);
    const publish = tools.tools.find((tool) => tool.name === "publish");
    expect(publish?.annotations?.readOnlyHint).toBe(false);
    expect(publish?.inputSchema.required).toContain("confirm");
    const createSite = tools.tools.find((tool) => tool.name === "create_site");
    expect(createSite?.inputSchema.required).toContain("confirm");
    const upload = tools.tools.find((tool) => tool.name === "upload_image");
    expect(upload?.annotations?.readOnlyHint).toBe(false);
    expect(upload?.annotations?.destructiveHint).toBe(false);
    expect(upload?.annotations?.idempotentHint).toBe(false);
    const del = tools.tools.find((tool) => tool.name === "delete_content");
    expect(del?.annotations?.readOnlyHint).toBe(false);
    expect(del?.annotations?.destructiveHint).toBe(true);
    expect(del?.annotations?.idempotentHint).toBe(false);
    expect(del?.inputSchema.required).toEqual(expect.arrayContaining(["kind", "slug", "confirm"]));
    const renameTag = tools.tools.find((tool) => tool.name === "rename_tag");
    expect(renameTag?.annotations?.readOnlyHint).toBe(false);
    expect(renameTag?.annotations?.destructiveHint).toBe(false);
    expect(renameTag?.inputSchema.required).toEqual(expect.arrayContaining(["from", "to"]));
    const deleteTag = tools.tools.find((tool) => tool.name === "delete_tag");
    expect(deleteTag?.annotations?.readOnlyHint).toBe(false);
    expect(deleteTag?.annotations?.destructiveHint).toBe(true);
    expect(deleteTag?.inputSchema.required).toEqual(expect.arrayContaining(["tag", "confirm"]));
    expect(client.getInstructions()).toContain("preview_changes");
    expect(del?.description).toContain("确认");
    const setTheme = tools.tools.find((tool) => tool.name === "set_theme");
    expect(setTheme?.annotations?.readOnlyHint).toBe(false);
    expect(setTheme?.annotations?.destructiveHint).toBe(true);
    expect(setTheme?.inputSchema.required).toEqual(expect.arrayContaining(["theme", "confirm"]));
    expect(setTheme?.description).toContain("保留内容");
    expect(client.getInstructions()).toContain("set_theme");
    expect(client.getInstructions()).toContain("只有用户明确确认后");
    expect(client.getInstructions()).toContain("explicitly confirms");
    expect(client.getServerVersion()?.version).toBe(SERVER_VERSION);
    const upsertNoteTool = tools.tools.find((tool) => tool.name === "upsert_note");
    expect(upsertNoteTool?.description).toContain("描述");
    expect(upsertNoteTool?.description).toContain("description");
    await close();
  });

  it("runs read -> stage -> validate -> publish -> status through MCP tool calls", async () => {
    const templates = await call(client, "list_templates");
    expect(templates.isError).toBe(false);
    expect(templates.body.themes.map((theme: { id: string }) => theme.id)).toEqual(["fuwari", "sphere", "cactus"]);
    expect(templates.text).not.toContain('"dir"');
    expect(templates.body.capabilityCatalog).toEqual(
      expect.arrayContaining([expect.objectContaining({ key: "notes", tier: "floor" }), expect.objectContaining({ key: "readingTime", tier: "extra" })]),
    );
    expect(templates.body.themes.find((theme: { id: string }) => theme.id === "fuwari")).toMatchObject({
      positioning: "轻量经典",
      positioningEn: "Lightweight classic",
    });

    const sites = await call(client, "get_site");
    expect(sites.body.sites[0].repo).toBe("my-site");
    expect(sites.body.sites.map((entry: { repo: string }) => entry.repo)).toEqual(["my-site"]);
    const archived = await call(client, "get_site", { site: "legacy-site" });
    expect(archived.isError).toBe(true);
    expect(archived.body.error.code).toBe("repo_archived");
    const archivedRootUrl = await call(client, "get_site", { site: "https://student.github.io/" });
    expect(archivedRootUrl.isError).toBe(true);
    expect(archivedRootUrl.body.error.code).toBe("repo_archived");

    const site = await call(client, "get_site", { site: "my-site" });
    expect(site.isError).toBe(false);
    expect(site.body.site).toMatchObject({ id: "student/my-site", theme: { id: "fuwari", name: "Fuwari" } });
    expect(site.body.posts[0]).toMatchObject({ slug: "hello", title: "Hello" });
    expect(site.text).not.toContain("src/content");
    expect(site.text).not.toContain("src/data");

    const meta = await call(client, "get_site", { site: "my-site", include_content: false });
    expect(meta.body.posts[0]).not.toHaveProperty("body");
    const queryHit = await call(client, "get_site", { site: "my-site", query: "HELLO BODY", include_content: false });
    expect(queryHit.isError).toBe(false);
    expect(queryHit.body).toMatchObject({ total: 1, query: "HELLO BODY" });
    expect(queryHit.body.posts[0]).toMatchObject({ slug: "hello" });
    expect(queryHit.body.posts[0]).not.toHaveProperty("body");
    const queryMiss = await call(client, "get_site", { site: "my-site", query: "no-such-text-anywhere", kind: "post" });
    expect(queryMiss.body).toMatchObject({ total: 0, posts: [] });
    expect(queryMiss.body.projects).toEqual([]);
    expect(queryMiss.body.notes).toEqual([]);
    const querySlugMiss = await call(client, "get_site", { site: "my-site", kind: "post", slug: "hello", query: "no-such-text" });
    expect(querySlugMiss.isError).toBe(true);
    expect(querySlugMiss.body.error.code).toBe("not_found");
    const queryInvalid = await call(client, "get_site", { site: "my-site", query: "   " });
    expect(queryInvalid.isError).toBe(true);
    expect(queryInvalid.body.error.code).toBe("invalid_input");

    const staged = await call(client, "upsert_post", {
      site: "my-site",
      slug: "mcp-post",
      title: "MCP Post",
      published: "2026-12-18",
      tags: ["mcp", "  agent ", "mcp"],
      body: "Written through MCP.",
    });
    expect(staged.isError).toBe(false);
    expect(staged.body).toMatchObject({ status: "staged", post: { slug: "mcp-post", published: "2026-12-18", tags: ["mcp", "agent"] } });
    expect(staged.body.pending).toEqual([{ kind: "post", action: "create", slug: "mcp-post", title: "MCP Post" }]);
    expect(staged.text).not.toContain("src/content");
    expect(fake.state.files.has("src/content/posts/mcp-post.md")).toBe(false);

    const validation = await call(client, "validate", { site: "my-site" });
    expect(validation.body).toMatchObject({ ok: true, errors: 0, pending: [{ kind: "post", slug: "mcp-post" }] });

    const missingConfirm = await call(client, "publish", { site: "my-site" });
    expect(missingConfirm.isError).toBe(true);
    expect(fake.state.files.has("src/content/posts/mcp-post.md")).toBe(false);

    const published = await call(client, "publish", { site: "my-site", confirm: true });
    expect(published.isError).toBe(false);
    expect(published.body).toMatchObject({
      status: "committed",
      files: 2,
      summary: [{ kind: "post", slug: "mcp-post" }, { kind: "agentGuide" }],
    });
    expect(published.text).not.toContain("src/content");
    expect(fake.state.files.get("AGENTS.md")).toContain("src/content/posts/*.md");
    expect(fake.state.files.get("src/content/posts/mcp-post.md")).toContain('title: "MCP Post"');
    expect(fake.state.files.get("src/content/posts/mcp-post.md")).toContain("Written through MCP.");

    const status = await call(client, "get_status", { site: "my-site", commit_sha: published.body.commitSha });
    expect(status.isError).toBe(false);
    expect(status.body).toMatchObject({ state: "done", site: "student/my-site" });
    expect(status.body.stages.some((stage: { id: string; state: string }) => stage.id === "render" && stage.state === "ok")).toBe(true);

    const after = await call(client, "get_site", { site: "my-site" });
    expect(after.body.pending).toEqual([]);
    expect(after.body.posts.map((post: { slug: string }) => post.slug)).toContain("mcp-post");
    await close();
  });

  it("stages profile/settings, exposes structured validation errors and discards", async () => {
    const rejectedProfile = await call(client, "update_profile", {
      name: "Rejected",
      website: "unknown schema key must be rejected, not silently stripped",
    });
    expect(rejectedProfile.isError).toBe(true);
    const profile = await call(client, "update_profile", { name: "Updated" });
    expect(profile.isError).toBe(false);
    expect(profile.body.profile).toMatchObject({ name: "Updated", tagline: "Hello", social: [] });
    expect(profile.body.pending).toEqual([{ kind: "profile", action: "update" }]);

    const options = await call(client, "update_options", {
      patch: { lang: "en", features: { rss: false }, menu: [{ label: " 文章 ", href: "/posts/" }] },
    });
    expect(options.isError).toBe(false);
    expect(options.body).toMatchObject({
      status: "staged",
      options: { lang: "en", features: { rss: false }, menu: [{ label: "文章", href: "/posts/" }] },
    });

    const invalid = await call(client, "update_options", { patch: { menu: [{ label: "缺失", href: "/missing/" }] } });
    expect(invalid.isError).toBe(true);
    expect(invalid.body.error.code).toBe("invalid_input");
    expect(invalid.body.error.issues).toEqual([
      expect.objectContaining({ scope: "site", field: "menu[0].href", code: "menu_target", level: "error" }),
    ]);
    expect(invalid.text).not.toContain("src/data");

    const validation = await call(client, "validate", { site: "my-site" });
    expect(validation.body.ok).toBe(true);
    expect(validation.body.pending.map((item: { kind: string }) => item.kind)).toEqual(["profile", "site"]);

    const discarded = await call(client, "discard_changes", { site: "my-site" });
    expect(discarded.isError).toBe(false);
    expect(discarded.body).toMatchObject({ discarded: true, files: 2 });
    expect(fake.state.files.get("src/data/profile.json")).toContain('"Demo"');
    expect(fake.state.files.get("src/data/site.json")).toBe(JSON.stringify({ lang: "zh_CN" }));

    const publishAfterDiscard = await call(client, "publish", { site: "my-site", confirm: true });
    expect(publishAfterDiscard.isError).toBe(true);
    expect(publishAfterDiscard.body.error.code).toBe("invalid_input");
    expect(fake.state.runs).toHaveLength(0);
    await close();
  });

  it("maps invalid content to structured issues without leaking repository paths", async () => {
    const bad = await call(client, "upsert_post", { slug: "Bad Slug", title: "", published: "2026-02-30", body: "x" });
    expect(bad.isError).toBe(true);
    expect(bad.body.error.code).toBe("invalid_input");
    expect(bad.body.error.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ scope: "post", field: "slug", code: "slug_invalid", level: "error" }),
        expect.objectContaining({ scope: "post", field: "title", code: "title_required", level: "error" }),
        expect.objectContaining({ scope: "post", field: "published", code: "date_invalid", level: "error" }),
      ]),
    );
    expect(bad.text).not.toContain("src/content");
    expect(bad.text).not.toContain(".md");
    expect(bad.body.error).not.toHaveProperty("details");
    expect(await fake.calls.some((item) => item.method === "PATCH")).toBe(false);
    await close();
  });

  it("filters, previews and stages projects and notes over the MCP protocol", async () => {
    const templates = await call(client, "list_templates");
    expect(templates.isError).toBe(false);
    const fuwari = templates.body.themes.find((theme: { id: string }) => theme.id === "fuwari");
    expect(fuwari).toMatchObject({ languages: ["zh_CN", "en"], supportsNotes: false });
    expect(fuwari.options).toContainEqual({ key: "themeColorHue", type: "number", default: 250 });
    expect(templates.body.themes.find((theme: { id: string }) => theme.id === "sphere").supportsNotes).toBe(true);
    const cactus = templates.body.themes.find((theme: { id: string }) => theme.id === "cactus");
    expect(cactus).toMatchObject({ supportsNotes: true, capabilities: { provides: ["notes", "katex", "search"] } });
    expect(cactus.options).toContainEqual({
      key: "features.katex",
      type: "boolean",
      default: true,
      requires: "katex",
    });
    expect(templates.text).not.toContain('"dir"');

    const single = await call(client, "get_site", { site: "my-site", kind: "post", slug: "hello" });
    expect(single.isError).toBe(false);
    expect(single.body).toMatchObject({ total: 1 });
    expect(single.body.posts).toHaveLength(1);
    expect(single.body.projects).toEqual([]);
    expect(single.body.notes).toEqual([]);
    expect(single.body.posts[0].body).toBe("Hello body.");

    const empty = await call(client, "preview_changes");
    expect(empty.isError).toBe(false);
    expect(empty.body).toMatchObject({ site: null, changes: [], total: 0 });
    const badFilter = await call(client, "get_site", { site: "my-site", slug: "hello" });
    expect(badFilter.isError).toBe(true);
    expect(badFilter.body.error.code).toBe("invalid_input");
    for (const args of [{ slug: "hello" }, { kind: "post", kinds: ["post"] }, { kinds: [] }]) {
      const invalid = await call(client, "get_site", args);
      expect(invalid.isError).toBe(true);
      expect(invalid.body.error.code).toBe("invalid_input");
    }
    const noSite = await call(client, "get_site");
    expect(noSite.isError).toBe(false);
    expect(noSite.body.sites[0].repo).toBe("my-site");

    const project = await call(client, "upsert_project", {
      site: "my-site",
      slug: "mcp-project",
      title: "MCP Project",
      description: "A staged project",
      order: 1,
      start: "2026-01",
      end: "present",
      body: "## Details\n\nProject details body.",
    });
    expect(project.isError).toBe(false);
    expect(project.body).toMatchObject({
      status: "staged",
      pending: [{ kind: "project", action: "create", slug: "mcp-project", title: "MCP Project" }],
    });
    expect(fake.state.files.has("src/content/projects/mcp-project.md")).toBe(false);

    const preview = await call(client, "preview_changes", { site: "my-site" });
    expect(preview.isError).toBe(false);
    expect(preview.body.changes.map((entry: { kind: string }) => entry.kind)).toEqual(["project", "agentGuide"]);
    expect(preview.body.pending).toContainEqual({ kind: "agentGuide", action: "create" });
    expect(preview.body.changes[0]).toMatchObject({
      kind: "project",
      action: "create",
      slug: "mcp-project",
      title: "MCP Project",
    });
    expect(preview.body.changes[0].fields).toEqual(
      expect.arrayContaining([{ field: "title", before: null, after: "MCP Project" }]),
    );
    expect(preview.body.changes[0].content).toContain("end: present");
    expect(preview.body.changes[0].content).toContain("Project details body.");
    const validation = await call(client, "validate", { site: "my-site" });
    expect(validation.body.ok).toBe(true);
    const discarded = await call(client, "discard_changes", { site: "my-site" });
    expect(discarded.body).toMatchObject({ discarded: true, files: 1 });

    const forbiddenCases: [string, unknown][] = [
      ["tags", ["no"]],
      ["tags", null],
      ["title", "Title"],
      ["summary", "Summary"],
      ["description", "Description"],
      ["cover", "/uploads/cover.png"],
    ];
    for (const [field, value] of forbiddenCases) {
      const badNote = await call(client, "upsert_note", {
        site: "my-site",
        slug: "bad-note",
        date: "2026-12-18",
        body: "Note body",
        [field]: value,
      });
      expect(badNote.isError).toBe(true);
      expect(badNote.body.error.code).toBe("invalid_input");
      expect(badNote.body.error.issues).toEqual([
        expect.objectContaining({ scope: "note", slug: "bad-note", field, code: "field_unsupported" }),
      ]);
    }
    const unsupported = await call(client, "upsert_note", {
      site: "my-site",
      slug: "note",
      date: "2026-12-18",
      body: "Note body",
    });
    expect(unsupported.isError).toBe(true);
    expect(unsupported.body.error.code).toBe("unsupported_capability");
    expect(fake.state.files.has("src/content/notes/note.md")).toBe(false);
    await close();
  });

  it("stages images and confirm-gated deletions through MCP and commits them together", async () => {
    const PNG_12 = "iVBORw0KGgoAAAAN";
    const unconfirmed = await call(client, "delete_content", { site: "my-site", kind: "post", slug: "hello" });
    expect(unconfirmed.isError).toBe(true);
    const declined = await call(client, "delete_content", {
      site: "my-site",
      kind: "post",
      slug: "hello",
      confirm: false,
    });
    expect(declined.isError).toBe(true);
    expect(fake.state.head).toBe("head1");
    expect(fake.state.files.has("src/content/posts/hello.md")).toBe(true);

    const uploaded = await call(client, "upload_image", {
      site: "my-site",
      name: "photo.png",
      base64: PNG_12,
      title: "AI upload",
      date: "2026-12-18",
    });
    expect(uploaded.isError).toBe(false);
    expect(uploaded.body).toMatchObject({
      status: "staged",
      image: { name: "AI-upload-2026-12-18.png", path: "/uploads/AI-upload-2026-12-18.png", bytes: 12 },
    });
    expect(uploaded.text).not.toContain(PNG_12);
    const deleted = await call(client, "delete_content", {
      site: "my-site",
      kind: "post",
      slug: "hello",
      confirm: true,
    });
    expect(deleted.isError).toBe(false);
    expect(deleted.body).toMatchObject({ status: "staged", kind: "post", slug: "hello", action: "delete" });
    const preview = await call(client, "preview_changes", { site: "my-site" });
    expect(preview.isError).toBe(false);
    expect(preview.body.pending).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "image", action: "create" }),
        expect.objectContaining({ kind: "post", action: "delete", slug: "hello" }),
      ]),
    );
    expect(preview.text).not.toContain(PNG_12);
    expect(preview.body.changes.find((entry: { kind: string }) => entry.kind === "image")).toMatchObject({
      action: "create",
      name: "AI-upload-2026-12-18.png",
      sitePath: "/uploads/AI-upload-2026-12-18.png",
      bytes: 12,
    });
    const validated = await call(client, "validate", { site: "my-site" });
    expect(validated.isError).toBe(false);
    expect(validated.body).toMatchObject({ ok: true, errors: 0, warnings: 0 });
    const published = await call(client, "publish", { site: "my-site", confirm: true });
    expect(published.isError).toBe(false);
    expect(published.body.status).toBe("committed");
    expect(published.body.summary).toContainEqual({ kind: "post", action: "delete", slug: "hello", title: "Hello" });
    expect(fake.state.files.has("public/uploads/AI-upload-2026-12-18.png")).toBe(true);
    expect(fake.state.files.has("src/content/posts/hello.md")).toBe(false);
    const after = await call(client, "validate", { site: "my-site" });
    expect(after.body.pending).toEqual([]);
    await close();
  });

  it("requires confirmation and switches themes through MCP with commit details", async () => {
    const unconfirmed = await call(client, "set_theme", { site: "my-site", theme: "sphere" });
    expect(unconfirmed.isError).toBe(true);
    const declined = await call(client, "set_theme", { site: "my-site", theme: "sphere", confirm: false });
    expect(declined.isError).toBe(true);
    expect(fake.state.head).toBe("head1");
    expect(fake.state.files.has("src/components/sphere/Badge.astro")).toBe(false);
    const switched = await call(client, "set_theme", { site: "my-site", theme: "sphere", confirm: true });
    expect(switched.isError).toBe(false);
    expect(switched.body).toMatchObject({
      status: "switched",
      site: "student/my-site",
      previousTheme: { id: "fuwari", name: "Fuwari" },
      theme: { id: "sphere", name: "Sphere", supportsNotes: true },
      pending: [],
    });
    expect(typeof switched.body.commitSha).toBe("string");
    expect(switched.body.files).toBeGreaterThan(0);
    expect(fake.state.files.has("src/components/sphere/Badge.astro")).toBe(true);
    expect(fake.state.files.get("src/content/posts/hello.md")).toContain('title: "Hello"');
    expect(fake.state.files.has("AGENTS.md")).toBe(true);
    const status = await call(client, "get_status", { site: "my-site", commit_sha: switched.body.commitSha });
    expect(status.isError).toBe(false);
    expect(status.body.run.sha).toBe(switched.body.commitSha);
    await close();
  });

  it("returns a theme-specific commit conflict hint without claiming staged changes", async () => {
    const initialManifest = fake.state.files.get(".site.json");
    const originalRequest = fake.gh.request.bind(fake.gh);
    let headReads = 0;
    (fake.gh as unknown as { request: typeof fake.gh.request }).request = (async (
      ...args: Parameters<typeof fake.gh.request>
    ) => {
      const result = await originalRequest(...args);
      if (args[0] === "GET" && args[1] === "/repos/student/my-site/git/ref/heads/main") {
        headReads += 1;
        if (headReads === 1) fake.state.head = "remote-moved";
      }
      return result;
    }) as typeof fake.gh.request;
    const conflict = await call(client, "set_theme", { site: "my-site", theme: "sphere", confirm: true });
    expect(conflict.isError).toBe(true);
    expect(conflict.body.error.code).toBe("commit_conflict");
    expect(conflict.body.error.hint).toContain("主题没有切换");
    expect(conflict.body.error.hint).toContain("theme was not changed");
    expect(conflict.body.error.hint).not.toContain("discard_changes");
    expect(fake.state.files.get(".site.json")).toBe(initialManifest);
    expect(fake.state.head).toBe("remote-moved");
    expect(fake.calls.some((call) => call.method === "PATCH")).toBe(false);
    await close();
  });

  it("reports auth_required with login instructions instead of throwing", async () => {
    const unauthServer = createColophonServer({
      config,
      getGitHub: async () => {
        throw new AuthError("auth_required", "还没有登录 GitHub。");
      },
    });
    const connected = await connect(unauthServer);
    const result = await call(connected.client, "get_site");
    expect(result.isError).toBe(true);
    expect(result.body.error).toMatchObject({ code: "auth_required", hint: expect.stringContaining("colophon-mcp login") });
    const noPending = await call(connected.client, "discard_changes");
    // discard_changes with nothing staged is a local no-op and does not require GitHub auth
    expect(noPending.isError).toBe(false);
    expect(noPending.body.discarded).toBe(false);
    await connected.close();
  });

  it("queues discard_changes behind an in-flight upsert and avoids an unauthorized race", async () => {
    const raceFake = createFakeGitHub();
    let authCalls = 0;
    let releaseFetch: () => void = () => {};
    let markFetchStarted: () => void = () => {};
    const fetchStarted = new Promise<void>((resolve) => {
      markFetchStarted = resolve;
    });
    const originalRequest = raceFake.gh.request.bind(raceFake.gh);
    let firstRequest = true;
    (raceFake.gh as unknown as { request: typeof raceFake.gh.request }).request = (async (
      ...args: Parameters<typeof raceFake.gh.request>
    ) => {
      if (firstRequest) {
        firstRequest = false;
        markFetchStarted();
        await new Promise<void>((resolve) => {
          releaseFetch = resolve;
        });
      }
      return originalRequest(...args);
    }) as typeof raceFake.gh.request;
    const raceServer = createColophonServer({
      config,
      getGitHub: async () => {
        authCalls += 1;
        return raceFake.gh;
      },
    });
    const connected = await connect(raceServer);
    const upserting = call(connected.client, "upsert_post", {
      site: "my-site",
      slug: "race",
      title: "Race",
      body: "Body",
    });
    // upsert_post 正在会话队列里读取远端状态，pending 尚未建立。
    await fetchStarted;
    const discarding = call(connected.client, "discard_changes", { site: "my-site" });
    await new Promise((resolve) => setTimeout(resolve, 30));
    releaseFetch();
    const [upserted, discarded] = await Promise.all([upserting, discarding]);
    expect(upserted.isError).toBe(false);
    expect(discarded.isError).toBe(false);
    expect(discarded.body).toMatchObject({ discarded: true, files: 1, summary: [{ kind: "post", slug: "race" }] });
    expect(authCalls).toBe(1);
    const validated = await call(connected.client, "validate", { site: "my-site" });
    expect(validated.body.pending).toEqual([]);
    expect(raceFake.state.head).toBe("head1");
    expect(raceFake.calls.some((item) => item.method === "PATCH")).toBe(false);
    await connected.close();
  });

  it("keeps both login command forms in bilingual auth_failed output", async () => {
    const failedServer = createColophonServer({
      config,
      getGitHub: async () => {
        throw new AuthError("auth_failed", "GitHub 登录已失效。");
      },
    });
    const connected = await connect(failedServer);
    const failed = await call(connected.client, "get_site");
    expect(failed.isError).toBe(true);
    expect(failed.body.error).toMatchObject({
      code: "auth_failed",
      message: expect.stringContaining("node <server.mjs> login"),
      hint: expect.stringContaining("node <server.mjs> login"),
    });
    expect(failed.body.error.message).toContain("colophon-mcp login");
    expect(failed.body.error.hint).toContain("colophon-mcp login");
    await connected.close();
  });

  it("searches staged content and stages post tag changes atomically", async () => {
    const first = await call(client, "upsert_post", {
      site: "my-site",
      slug: "tag-a",
      title: "Tag A",
      published: "2026-12-18",
      tags: ["alpha", "beta", " beta "],
      body: "Tag A body",
    });
    expect(first.isError).toBe(false);
    const second = await call(client, "upsert_post", {
      site: "my-site",
      slug: "tag-b",
      title: "Tag B",
      published: "2026-12-19",
      tags: ["alpha", "gamma"],
      body: "Tag B body",
    });
    expect(second.isError).toBe(false);

    const found = await call(client, "get_site", { site: "my-site", kinds: ["post"], query: "ALPHA" });
    expect(found.isError).toBe(false);
    expect(found.body.total).toBe(2);
    expect(found.body.posts.map((post: { slug: string }) => post.slug)).toEqual(expect.arrayContaining(["tag-a", "tag-b"]));
    expect(found.body.projects).toEqual([]);
    expect(found.body.notes).toEqual([]);
    const paged = await call(client, "get_site", { site: "my-site", kinds: ["post"], query: "tag", limit: 1, offset: 1 });
    expect(paged.body).toMatchObject({ total: 2, returned: 1, limit: 1, offset: 1, truncated: false });

    const invalidRename = await call(client, "rename_tag", { site: "my-site", from: "alpha", to: " alpha " });
    expect(invalidRename.isError).toBe(true);
    expect(invalidRename.body.error.code).toBe("invalid_input");
    const longRename = await call(client, "rename_tag", { site: "my-site", from: "alpha", to: "x".repeat(31) });
    expect(longRename.isError).toBe(true);
    expect(longRename.text).not.toContain("src/content");

    const renamed = await call(client, "rename_tag", { site: "my-site", from: " alpha ", to: "beta" });
    expect(renamed.isError).toBe(false);
    expect(renamed.body).toMatchObject({ status: "staged", action: "rename", matched: 2 });
    expect(renamed.body.updated).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ slug: "tag-a", tags: ["beta"] }),
        expect.objectContaining({ slug: "tag-b", tags: ["beta", "gamma"] }),
      ]),
    );
    expect(fake.state.files.has("src/content/posts/tag-a.md")).toBe(false);
    const previewRename = await call(client, "preview_changes", { site: "my-site" });
    expect(previewRename.body.changes.map((entry: { slug?: string }) => entry.slug)).toEqual(
      expect.arrayContaining(["tag-a", "tag-b"]),
    );
    expect(previewRename.body.changes.find((entry: { slug?: string }) => entry.slug === "tag-b")?.fields)
      .toEqual(expect.arrayContaining([expect.objectContaining({ field: "tags" })]));
    expect((await call(client, "validate", { site: "my-site" })).body.ok).toBe(true);

    const missingConfirm = await call(client, "delete_tag", { site: "my-site", tag: "beta" });
    expect(missingConfirm.isError).toBe(true);
    const noop = await call(client, "rename_tag", { site: "my-site", from: "absent", to: "anything" });
    expect(noop.isError).toBe(false);
    expect(noop.body).toMatchObject({ status: "noop", matched: 0, updated: [] });

    const deleted = await call(client, "delete_tag", { site: "my-site", tag: "beta", confirm: true });
    expect(deleted.isError).toBe(false);
    expect(deleted.body).toMatchObject({ status: "staged", action: "delete", matched: 2 });
    expect(deleted.body.updated).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ slug: "tag-a", tags: [] }),
        expect.objectContaining({ slug: "tag-b", tags: ["gamma"] }),
      ]),
    );
    const committed = await call(client, "publish", { site: "my-site", confirm: true });
    expect(committed.isError).toBe(false);
    expect(fake.state.files.get("src/content/posts/tag-a.md")).toContain("tags: []");
    expect(fake.state.files.get("src/content/posts/tag-b.md")).toContain("tags: [\"gamma\"]");

    const noopAfter = await call(client, "delete_tag", { site: "my-site", tag: "absent", confirm: true });
    expect(noopAfter.isError).toBe(false);
    expect(noopAfter.body).toMatchObject({ status: "noop", matched: 0, updated: [] });
    expect((await call(client, "preview_changes", { site: "my-site" })).body.total).toBe(0);
    await close();
  });

  it("merges tag edits with existing staging and preserves translation tags and extra fields", async () => {
    fake.state.files.set(
      "src/content/posts/hello.md",
      `---\ntitle: "Hello"\npublished: 2026-12-01\ndescription: "First post"\ntags: ["start"]\ncover: ""\nseries: "keep-me"\n---\n\nHello body.\n`,
    );
    fake.state.files.set(
      "src/content/posts/hello.en.md",
      `---\ntitle: "Hello EN"\npublished: 2026-12-01\ndescription: "EN summary"\ntags: ["start"]\ncover: ""\nlang: en\ntranslationOf: hello\ncustomEn: "keep-en"\n---\n\nHello EN body.\n`,
    );

    const staged = await call(client, "upsert_post", {
      site: "my-site",
      slug: "pending-new",
      title: "Pending New",
      published: "2026-12-20",
      tags: ["start"],
      body: "Pending body",
    });
    expect(staged.isError).toBe(false);
    const renamed = await call(client, "rename_tag", { site: "my-site", from: " start ", to: "  begin  " });
    expect(renamed.isError).toBe(false);
    expect(renamed.body.matched).toBe(2);
    expect(renamed.body.updated.map((item: { slug: string }) => item.slug)).toEqual(
      expect.arrayContaining(["hello", "pending-new"]),
    );
    const preview = await call(client, "preview_changes", { site: "my-site" });
    const entries = preview.body.changes as { slug?: string; locale?: string; content?: string }[];
    expect(entries.map((entry) => entry.slug)).toEqual(expect.arrayContaining(["hello", "pending-new"]));
    expect(entries.some((entry) => entry.locale === "en" && entry.slug === "hello")).toBe(true);
    expect(preview.body.pending.map((item: { slug?: string }) => item.slug)).toEqual(
      expect.arrayContaining(["hello", "pending-new"]),
    );

    const published = await call(client, "publish", { site: "my-site", confirm: true });
    expect(published.isError).toBe(false);
    const mainFile = fake.state.files.get("src/content/posts/hello.md") ?? "";
    const translationFile = fake.state.files.get("src/content/posts/hello.en.md") ?? "";
    expect(mainFile).toContain('tags: ["begin"]');
    expect(mainFile).toContain("series: keep-me");
    expect(translationFile).toContain('tags: ["begin"]');
    expect(translationFile).toContain("customEn: keep-en");
    expect(translationFile).toContain("Hello EN body.");
    expect(fake.state.files.get("src/content/posts/pending-new.md")).toContain('tags: ["begin"]');

    const later = await call(client, "upsert_post", {
      site: "my-site",
      slug: "pending-later",
      title: "Pending Later",
      published: "2026-12-21",
      body: "Later",
    });
    expect(later.isError).toBe(false);
    const sameTag = await call(client, "rename_tag", { site: "my-site", from: "begin", to: " begin " });
    expect(sameTag.isError).toBe(true);
    expect(sameTag.body.error.code).toBe("invalid_input");
    const afterError = await call(client, "preview_changes", { site: "my-site" });
    expect(afterError.body.changes.some((entry: { slug?: string }) => entry.slug === "pending-later")).toBe(true);
    await call(client, "discard_changes", { site: "my-site" });
    await close();
  });

  it("validates tag length after trimming", async () => {
    const thirty = "t".repeat(30);
    const padded = `  ${thirty}  `;
    const renamed = await call(client, "rename_tag", { site: "my-site", from: " start ", to: padded });
    expect(renamed.isError).toBe(false);
    expect(renamed.body.updated).toEqual(expect.arrayContaining([expect.objectContaining({ slug: "hello", tags: [thirty] })]));
    const blank = await call(client, "rename_tag", { site: "my-site", from: "   ", to: "x" });
    expect(blank.isError).toBe(true);
    const tooLong = await call(client, "rename_tag", { site: "my-site", from: thirty, to: ` ${"y".repeat(31)} ` });
    expect(tooLong.isError).toBe(true);
    await close();
  });

  it("requires confirmation and rejects invalid create_site input before touching GitHub", async () => {
    const unconfirmed = await call(client, "create_site", { theme: "fuwari", repo: "../bad" });
    expect(unconfirmed.isError).toBe(true);
    expect(fake.calls).toHaveLength(0);
    const bad = await call(client, "create_site", { theme: "fuwari", repo: "../bad", confirm: true });
    expect(bad.isError).toBe(true);
    expect(bad.body.error.code).toBe("invalid_input");
    expect(fake.calls.filter((item) => item.path.includes("/generate"))).toHaveLength(0);
    await close();
  });
});
