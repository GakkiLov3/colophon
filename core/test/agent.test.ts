import { describe, expect, it } from "vitest";
import {
  agentsGuideChange,
  commitAgentChanges,
  mergeAgentsGuide,
  prepareOptionsUpdate,
  renderAgentsGuide,
  validateSiteState,
} from "../src/index";
import { toBase64 } from "../src/github";
import { makeGitHub, manifest, site } from "./helpers";

const notesManifest = {
  ...manifest,
  content: { ...manifest.content, notes: "src/content/notes" },
  capabilities: { catalog: 1, provides: ["notes"] },
};

const baseSite = {
  ...site,
  owner: "student",
  repo: "student.github.io",
  manifest: notesManifest,
  url: "https://student.github.io/",
};

describe("AGENTS.md guide", () => {
  it("renders content paths and the no-tags notes rule from the manifest", () => {
    const guide = renderAgentsGuide(baseSite);
    expect(guide).toContain("<!-- colophon:agents-guide:start -->");
    expect(guide).toContain("`src/content/posts/*.md`");
    expect(guide).toContain("`src/content/notes/*.md`");
    expect(guide).toContain("不支持 tags");
    expect(guide).toContain("https://student.github.io/");
    expect(guide).toContain("`src/data/profile.json`");
    expect(guide).not.toContain("未提供 notes 能力");
  });

  it("omits the notes path and states it is unavailable when the theme has no notes capability", () => {
    const guide = renderAgentsGuide({ ...site, manifest });
    expect(guide).not.toContain("src/content/notes/*.md");
    expect(guide).toContain("未提供 notes 能力");
  });

  it("preserves custom content and updates only the managed block", () => {
    const oldBlock = `${renderAgentsGuide(baseSite).replace("`src/content/posts/*.md`", "`old-dir/*.md`")}`;
    const custom = `# My own instructions\n\nKeep this.\n\n${oldBlock}\n\nMore custom text.\n`;
    const merged = mergeAgentsGuide(custom, renderAgentsGuide(baseSite));
    expect(merged).toContain("# My own instructions");
    expect(merged).toContain("More custom text.");
    expect(merged).toContain("`src/content/posts/*.md`");
    expect(merged).not.toContain("`old-dir/*.md`");
    expect(mergeAgentsGuide(merged, renderAgentsGuide(baseSite))).toBe(merged);
    expect(agentsGuideChange(baseSite, merged)).toBeNull();
    expect(agentsGuideChange(baseSite, null)?.path).toBe("AGENTS.md");
    expect(agentsGuideChange(baseSite, null)?.content).toContain("# Colophon 站点 — Agent 指南");
  });

  it("appends the managed block to a custom file without markers", () => {
    const origin = "# My repo\n\nHand-written notes.\n";
    const merged = mergeAgentsGuide(origin, renderAgentsGuide(baseSite));
    expect(merged.startsWith(origin.trimEnd())).toBe(true);
    expect(merged).toContain("<!-- colophon:agents-guide:start -->");
    expect(merged.endsWith("\n")).toBe(true);
  });

  it("does not touch malformed or duplicated markers", () => {
    const block = renderAgentsGuide(baseSite);
    const malformed = `# Keep me\n${block.split("\n")[0]}\nuser text without end`;
    expect(mergeAgentsGuide(malformed, block)).toBe(malformed);
    const twice = `${block}\n${block}`;
    expect(mergeAgentsGuide(twice, block)).toBe(twice);
  });
});

describe("prepareOptionsUpdate", () => {
  it("merges patches, trims menu fields, and keeps existing values", () => {
    const current = { themeColorHue: 120, identity: { footer: "old" }, features: { rss: true } };
    const result = prepareOptionsUpdate(notesManifest, current, {
      themeColorHue: 250,
      identity: { footer: "  new footer  " },
      menu: [{ label: "  文章  ", href: "  /posts/  " }],
      features: { rss: false },
    });
    expect(result.issues).toEqual([]);
    expect(result.options).toEqual({
      themeColorHue: 250,
      identity: { footer: "new footer" },
      menu: [{ label: "文章", href: "/posts/" }],
      features: { rss: false },
    });
  });

  it("clears identity and menu with null", () => {
    const result = prepareOptionsUpdate(notesManifest, { identity: { footer: "x" }, menu: [{ label: "首页", href: "/" }] }, { identity: null, menu: null });
    expect(result.issues).toEqual([]);
    expect(result.options.identity).toBeUndefined();
    expect(result.options.menu).toBeUndefined();
  });

  it("surfaces invalid identity, menu, language and option values as errors", () => {
    expect(prepareOptionsUpdate(notesManifest, {}, { identity: "nope" }).issues[0]).toMatchObject({ level: "error", code: "identity_invalid" });
    expect(prepareOptionsUpdate(notesManifest, {}, { identity: { logo: 42 } }).issues[0]).toMatchObject({ level: "error", code: "identity_invalid" });
    expect(prepareOptionsUpdate(notesManifest, {}, { menu: "nope" }).issues[0]).toMatchObject({ level: "error", code: "menu_invalid" });
    const routed = { ...notesManifest, routes: [{ path: "/", label: "首页" }, { path: "/posts/", label: "文章" }] };
    expect(prepareOptionsUpdate(routed, {}, { menu: [{ label: "首页", href: "https://evil.example" }] }).issues[0]).toMatchObject({ level: "error", code: "menu_target" });
    expect(prepareOptionsUpdate({ ...notesManifest, languages: ["zh_CN", "en"] }, {}, { lang: "fr" }).issues[0]).toMatchObject({ level: "error", code: "lang_unsupported" });
  });
});

describe("validateSiteState", () => {
  it("combines profile, post, project, note and broken-file issues", () => {
    const state = {
      site: { ...baseSite, manifest: notesManifest },
      profile: { name: "", tagline: "", avatar: "javascript:alert(1)", bio: "", email: "bad", social: [] },
      posts: [{ slug: "Bad Slug", title: "T", published: "2026-02-30", description: "", tags: [], cover: "", body: "" }],
      projects: [{ slug: "p1", title: "P", cover: "", link: "javascript:1", description: "", order: 1, body: "" }],
      notes: [{ slug: "n1", date: "2026-02-30", body: "" }],
      options: {},
      broken: [{ path: "src/content/posts/x.md", reason: "bad yaml" }],
    };
    const issues = validateSiteState(state);
    expect(issues.some((issue) => issue.code === "name_required")).toBe(true);
    expect(issues.some((issue) => issue.code === "slug_invalid")).toBe(true);
    expect(issues.some((issue) => issue.code === "date_invalid")).toBe(true);
    expect(issues.some((issue) => issue.code === "note_date_invalid")).toBe(true);
    expect(issues.some((issue) => issue.code === "note_empty")).toBe(true);
    expect(issues.some((issue) => issue.code === "broken_content" && issue.level === "error")).toBe(true);
  });

  it("passes a valid site", () => {
    const state = {
      site: baseSite,
      profile: { name: "Yankuang", tagline: "", avatar: "", bio: "", email: "", social: [] },
      posts: [{ slug: "hello", title: "Hello", published: "2026-12-18", description: "", tags: ["x"], cover: "", body: "Body" }],
      projects: [],
      notes: [],
      options: {},
    };
    expect(validateSiteState(state)).toEqual([]);
  });
});

describe("commitAgentChanges", () => {
  function stubServer(parentSha = "p", actualHead = parentSha, existingGuide: string | null = null) {
    return (call: { method: string; path: string; body: unknown }) => {
      if (call.path.startsWith("/repos/student/student.github.io/contents/AGENTS.md")) {
        return existingGuide === null
          ? { status: 404, body: { message: "not found" } }
          : { body: { content: toBase64(existingGuide), type: "file", encoding: "base64" } };
      }
      if (call.path === "/repos/student/student.github.io/git/ref/heads/main") {
        return { body: { object: { sha: actualHead } } };
      }
      if (call.path === `/repos/student/student.github.io/git/commits/${actualHead}`) {
        return { body: { sha: actualHead, tree: { sha: "t0" } } };
      }
      if (call.path === "/repos/student/student.github.io/git/blobs") return { body: { sha: "blob" } };
      if (call.path === "/repos/student/student.github.io/git/trees") return { body: { sha: "t1" } };
      if (call.path === "/repos/student/student.github.io/git/commits") return { body: { sha: "c1" } };
      if (call.path === "/repos/student/student.github.io/git/refs/heads/main") return { body: {} };
      return { status: 404, body: { message: "not found" } };
    };
  }

  it("commits allowed content/options changes in one commit with the expected parent", async () => {
    const { gh, calls } = makeGitHub(stubServer("p", "p"));
    const guideSite = { ...baseSite, manifest: { ...notesManifest, id: "fuwari" } };
    const validPost = '---\ntitle: "Hello"\npublished: 2026-12-18\ndescription: ""\ntags: []\ncover: ""\n---\n\nBody\n';
    const validProject = '---\ntitle: "P"\ncover: ""\nlink: ""\ndescription: ""\norder: 1\n---\n\nBody\n';
    const validNote = '---\ndate: 2026-12-18\n---\n\nNote\n';
    const validProfile = JSON.stringify({ name: "Student", tagline: "", avatar: "", bio: "", email: "", social: [] });
    const result = await commitAgentChanges(
      gh,
      guideSite,
      [
        { path: "src/content/posts/hello.md", content: validPost },
        { path: "src/content/projects/p.md", content: validProject },
        { path: "src/content/notes/n.md", content: validNote },
        { path: "src/data/profile.json", content: validProfile },
        { path: "src/data/site.json", content: "{}" },
        { path: "AGENTS.md", content: renderAgentsGuide(guideSite) },
      ],
      { expectedParentSha: "p" },
    );
    expect(result).toEqual({ commitSha: "c1", previousSha: "p", files: 6 });
    const commit = calls.find((call) => call.path === "/repos/student/student.github.io/git/commits" && call.method === "POST");
    expect((commit?.body as { message: string }).message).toContain("colophon: agent update");
    expect(calls.filter((call) => call.method === "PATCH")).toHaveLength(1);
  });

  it("rejects paths outside content and settings before calling GitHub", async () => {
    const { gh, calls } = makeGitHub(stubServer());
    const invalid = [
      { path: "astro.config.mjs", content: "x" },
      { path: ".github/workflows/deploy.yml", content: "x" },
      { path: "../outside.md", content: "x" },
      { path: "/src/content/posts/hello.md", content: "x" },
      { path: "src/content/posts/../evil.md", content: "x" },
      { path: "src/content/posts/hello.md", content: null },
      { path: "src/content/posts/Bad_Slug.md", content: "x" },
      { path: "src/content/notes/n.md", content: "x" },
      { path: "src/data/site.json", content: "[]" },
      { path: "src/data/profile.json", content: "not json" },
      { path: "AGENTS.md", content: "overwrite custom user agents file" },
    ];
    for (const change of invalid) {
      await expect(commitAgentChanges(gh, site, [change as never])).rejects.toMatchObject({ code: "invalid_input" });
    }
    await expect(commitAgentChanges(gh, site, [])).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      commitAgentChanges(gh, site, [
        { path: "src/data/site.json", content: "{}" },
        { path: "src/data/site.json", content: "{}" },
      ]),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(calls).toHaveLength(0);
  });

  it("accepts the canonical managed guide block with surrounding user text and rejects arbitrary blocks", async () => {
    const guideSite = { ...baseSite, manifest: { ...notesManifest, id: "fuwari" } };
    const block = renderAgentsGuide(guideSite);
    const withHuman = `# My own notes\n\n${block}\n\nCustom notes after the block.\n`;
    const oldBlock = block.replace("Colophon 站点 — Agent 指南", "Colophon 旧版指南");
    const existingGuide = `# My own notes\n\n${oldBlock}\n\nCustom notes after the block.\n`;
    const { gh, calls } = makeGitHub(stubServer("p", "p", existingGuide));
    const result = await commitAgentChanges(gh, guideSite, [{ path: "AGENTS.md", content: withHuman }], { expectedParentSha: "p" });
    expect(result).toMatchObject({ commitSha: "c1", previousSha: "p", files: 1 });
    expect(calls.filter((call) => call.method === "PATCH")).toHaveLength(1);

    const forged = [
      block.replace("Colophon", "pwned"),
      `${block}\n${block}`,
      block.replace("<!-- colophon:agents-guide:start -->", ""),
      block.replace("<!-- colophon:agents-guide:end -->", ""),
    ];
    for (const content of forged) {
      const before = calls.length;
      await expect(commitAgentChanges(gh, guideSite, [{ path: "AGENTS.md", content }])).rejects.toMatchObject({ code: "invalid_input" });
      expect(calls.length).toBe(before);
    }
  });

  it("rejects a stale expectedParentSha and does not patch the ref", async () => {
    const { gh, calls } = makeGitHub(stubServer("old", "new"));
    await expect(
      commitAgentChanges(
        gh,
        baseSite,
        [{ path: "src/data/site.json", content: "{}" }],
        { expectedParentSha: "old" },
      ),
    ).rejects.toMatchObject({ code: "commit_conflict" });
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);
  });
});
