import { describe, expect, it } from "vitest";
import {
  applyPendingChanges,
  makeNoteSlug,
  manifestNotesDir,
  noteChange,
  notePath,
  notesEnabled,
  normalizeDate,
  parseNote,
  removeNoteChange,
  sanitizePendingChanges,
  serializeNote,
  sortNotes,
} from "../src/content";
import { getSiteStateGraphQL, loadSiteState } from "../src/graphql-site";
import { publish } from "../src/publish";
import { contentRoots, planRollback } from "../src/history";
import { validateManifest, validateNote } from "../src/validate";
import type { Note, Site, SiteManifest, SiteState } from "../src/types";
import { makeGitHub, manifest, site } from "./helpers";

const notesManifest: SiteManifest = {
  ...manifest,
  content: {
    ...manifest.content,
    notes: "src/content/notes",
  },
  capabilities: { catalog: 1, provides: ["katex", "themeColor", "notes"] },
};

const notesSite: Site = { ...site, manifest: notesManifest };

const noteText = (date: string, body: string): string =>
  serializeNote({ slug: "x", date, body });

const note = (overrides: Partial<Note> = {}): Note => ({
  slug: "20261216-1730",
  date: "2026-12-16",
  body: "今天试了一个新的互动方式。",
  ...overrides,
});

describe("notes contract", () => {
  it("parses and serializes notes with contract fields only (no tags)", () => {
    const parsed = parseNote("20261216-1730", noteText("2026-12-16", "第一行\n\n第二行"));
    expect(parsed).toEqual({
      slug: "20261216-1730",
      date: "2026-12-16",
      body: "第一行\n\n第二行",
    });
    expect(serializeNote(parsed)).toBe("---\ndate: 2026-12-16\n---\n\n第一行\n\n第二行\n");
  });

  it("accepts quoted/unquoted dates and ignores legacy tags frontmatter", () => {
    const legacy = parseNote("a", "---\ndate: 2026-12-16\ntags:\n  - 校园\n  - 课堂\n---\n正文");
    expect(legacy).toEqual({ slug: "a", date: "2026-12-16", body: "正文" });

    const quoted = parseNote("b", '---\ndate: "2026-01-02"\n---\n正文');
    expect(quoted).toEqual({ slug: "b", date: "2026-01-02", body: "正文" });

    const missing = parseNote("c", "正文没有 frontmatter");
    expect(missing.date).toBe("");
    expect(missing.body).toBe("正文没有 frontmatter");
  });

  it("rejects impossible calendar dates in normalizeDate and validateNote", () => {
    expect(normalizeDate("2026-02-30")).toBe("");
    expect(normalizeDate("2025-02-29")).toBe("");
    expect(normalizeDate("2024-02-29")).toBe("2024-02-29");
    expect(parseNote("x", "---\ndate: 2026-04-31\n---\n正文").date).toBe("");
    const issues = validateNote(note({ date: "2026-02-30" }));
    expect(issues.some((issue) => issue.level === "error" && issue.code === "note_date_invalid")).toBe(true);
  });

  it("sorts by date desc then slug desc for same-day notes", () => {
    const sorted = sortNotes([
      note({ slug: "20261215-0900", date: "2026-12-15" }),
      note({ slug: "20261216-0800", date: "2026-12-16" }),
      note({ slug: "20261216-1730", date: "2026-12-16" }),
    ]);
    expect(sorted.map((item) => item.slug)).toEqual(["20261216-1730", "20261216-0800", "20261215-0900"]);
  });

  it("generates UTC YYYYMMDD-HHmm slugs with collision suffixes", () => {
    const now = new Date("2026-12-16T17:30:45Z");
    expect(makeNoteSlug(now)).toBe("20261216-1730");
    expect(makeNoteSlug(now, ["20261216-1730"])).toBe("20261216-1730-2");
    expect(makeNoteSlug(now, ["20261216-1730", "20261216-1730-2"])).toBe("20261216-1730-3");
    // UTC date, not local date
    expect(makeNoteSlug(new Date("2026-12-16T23:59:00Z"))).toBe("20261216-2359");
  });

  it("enables notes only when capability and content dir are both present", () => {
    expect(notesEnabled(notesManifest)).toBe(true);
    expect(manifestNotesDir(notesManifest)).toBe("src/content/notes");
    expect(notesEnabled({ ...notesManifest, capabilities: { catalog: 1, provides: [] } })).toBe(false);
    expect(
      notesEnabled({
        ...notesManifest,
        content: { posts: notesManifest.content.posts, projects: notesManifest.content.projects, profile: notesManifest.content.profile },
      }),
    ).toBe(false);
    expect(notesEnabled(manifest)).toBe(false);
    expect(manifestNotesDir(manifest)).toBeNull();

    const whitespace = {
      ...manifest,
      content: { ...manifest.content, notes: "   " },
      capabilities: { catalog: 1, provides: ["notes"] },
    };
    expect(manifestNotesDir(whitespace)).toBeNull();
    expect(notesEnabled(whitespace)).toBe(false);

    const declaredWithoutCapability: SiteManifest = {
      ...notesManifest,
      capabilities: { catalog: 1, provides: ["katex"] },
    };
    expect(notesEnabled(declaredWithoutCapability)).toBe(false);
    expect(() => notePath(declaredWithoutCapability, "x")).toThrow(/notes are not enabled/);

    expect(notePath(notesManifest, "20261216-1730")).toBe("src/content/notes/20261216-1730.md");
    expect(() => notePath(manifest, "x")).toThrow(/content\.notes/);
  });
});

describe("validateNote", () => {
  it("accepts a valid note", () => {
    expect(validateNote(note())).toEqual([]);
  });

  it("reports empty body, invalid date and invalid slug as errors", () => {
    const codes = validateNote(note({ slug: "Bad_Slug", date: "2026-13-40", body: "   " }))
      .filter((issue) => issue.level === "error")
      .map((issue) => issue.code)
      .sort();
    expect(codes).toEqual(["note_date_invalid", "note_empty", "note_slug_invalid"]);
  });

  it("accepts any non-empty body and reports no tag warnings", () => {
    expect(validateNote(note({ body: "一行也够" }))).toEqual([]);
  });

  it("validates manifest notes declarations", () => {
    expect(validateManifest(notesManifest)).toEqual([]);
    expect(validateManifest(manifest)).toEqual([]);
    const missingDir = validateManifest({
      ...manifest,
      capabilities: { catalog: 1, provides: ["notes"] },
    });
    expect(missingDir.some((issue) => issue.path === ".site.json#content.notes")).toBe(true);
    const emptyDir = validateManifest({
      ...notesManifest,
      content: { ...notesManifest.content, notes: "  " },
    });
    expect(emptyDir.some((issue) => issue.path === ".site.json#content.notes")).toBe(true);
  });
});

describe("pending note changes", () => {
  const state = (): SiteState => ({
    site: notesSite,
    profile: { name: "Student", tagline: "", avatar: "", bio: "", email: "", social: [] },
    posts: [],
    projects: [],
    notes: [note({ slug: "20261215-0900", date: "2026-12-15", body: "旧小笺" })],
    options: {},
    lastRun: null,
  });

  it("sanitizes and applies note adds, edits and deletes", () => {
    const added = note({ slug: "20261216-1730", date: "2026-12-16", body: "新小笺" });
    const changes = [
      noteChange(notesManifest, added),
      removeNoteChange(notesManifest, "20261215-0900"),
      { path: "src/content/notes/../escape.md", content: "x" },
      { path: "src/content/notes/Bad.md", content: "x" },
      { path: "src/content/notes/broken.md", content: "---\ndate: [bad\n---\n" },
      { path: "src/content/posts/a.md", content: "---\ntitle: \"x\"\npublished: 2026-01-01\n---\nok" },
    ];
    const sanitized = sanitizePendingChanges(notesManifest, changes);
    expect(sanitized.map((change) => change.path)).toEqual([
      "src/content/notes/20261216-1730.md",
      "src/content/notes/20261215-0900.md",
      "src/content/posts/a.md",
    ]);

    const next = applyPendingChanges(state(), sanitized);
    expect(next.notes.map((item) => item.slug)).toEqual(["20261216-1730"]);
    expect(next.notes[0]?.body).toBe("新小笺");
    expect(next.posts).toHaveLength(1);
  });

  it("drops note pending changes when the theme does not provide notes", () => {
    const changes = [noteChange(notesManifest, note())];
    expect(sanitizePendingChanges(manifest, changes)).toEqual([]);
    const stateWithoutNotes = state();
    const next = applyPendingChanges({ ...stateWithoutNotes, site }, changes);
    expect(next.notes).toEqual(stateWithoutNotes.notes);
  });
});

describe("note publishing and rollback", () => {
  it("allows note paths only when notes are enabled", async () => {
    const ok = makeGitHub((call) => {
      if (call.method === "GET" && call.path.includes("/git/ref/heads/main")) {
        return { body: { object: { sha: "p" } } };
      }
      if (call.method === "GET" && call.path.includes("/git/commits/p")) {
        return { body: { sha: "p", tree: { sha: "t0" } } };
      }
      if (call.method === "POST" && call.path.endsWith("/git/blobs")) return { body: { sha: "b1" } };
      if (call.method === "POST" && call.path.endsWith("/git/trees")) return { body: { sha: "t1" } };
      if (call.method === "POST" && call.path.endsWith("/git/commits")) return { body: { sha: "c1" } };
      if (call.method === "PATCH") return { body: {} };
      return { status: 404, body: {} };
    });
    await expect(
      publish(ok.gh, notesSite, [noteChange(notesManifest, note())]),
    ).resolves.toMatchObject({ files: 1 });

    const deny = makeGitHub(() => ({ status: 500, body: {} }));
    await expect(publish(deny.gh, site, [noteChange(notesManifest, note())])).rejects.toMatchObject({
      code: "invalid_input",
    });
  });

  it("includes the notes root in contentRoots only when the manifest declares it", () => {
    expect(contentRoots(notesSite)).toEqual([
      "src/content/posts",
      "src/content/projects",
      "src/content/notes",
      "src/data/profile.json",
      "src/data/site.json",
    ]);
  });

  const b64 = (text: string) => btoa(text);
  const treeBody = (entries: Record<string, string>) => ({
    body: { tree: Object.entries(entries).map(([path, sha]) => ({ path, sha, type: "blob" })) },
  });

  it("rolls back to a pre-notes commit and removes notes, while allowing optional notes on one side", async () => {
    const oldManifest = { ...manifest, name: "Fuwari 0.3.8" };
    const { gh } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/student/student.github.io/contents/.site.json")) {
        const current = call.path.includes("ref=head");
        return { body: { content: b64(JSON.stringify(current ? notesManifest : oldManifest)), type: "file" } };
      }
      if (call.path === "/repos/student/student.github.io/git/ref/heads/main") {
        return { body: { object: { sha: "head" } } };
      }
      if (call.path.includes("/git/trees/head")) {
        return treeBody({
          "src/content/posts/a.md": "p1",
          "src/content/notes/20261216-1730.md": "n1",
          "src/data/site.json": "o1",
        });
      }
      if (call.path.includes("/git/trees/old")) {
        return treeBody({ "src/content/posts/a.md": "p1", "src/data/site.json": "o0" });
      }
      return { status: 404, body: {} };
    });
    const plan = await planRollback(gh, notesSite, "old");
    expect(plan.write).toEqual([{ path: "src/data/site.json", sha: "o0" }]);
    expect(plan.remove).toEqual(["src/content/notes/20261216-1730.md"]);
    expect(plan.removesNotes).toBe(true);
  });

  it("refuses rollback only when both sides declare different notes dirs", async () => {
    const differentNotes = {
      ...manifest,
      content: { ...manifest.content, notes: "src/content/journal" },
    };
    const { gh } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/student/student.github.io/contents/.site.json")) {
        const current = call.path.includes("ref=head");
        return { body: { content: b64(JSON.stringify(current ? notesManifest : differentNotes)), type: "file" } };
      }
      if (call.path === "/repos/student/student.github.io/git/ref/heads/main") {
        return { body: { object: { sha: "head" } } };
      }
      return { status: 404, body: {} };
    });
    await expect(planRollback(gh, notesSite, "old")).rejects.toMatchObject({
      message: expect.stringMatching(/切回那套主题/),
    });
  });
});

describe("GraphQL and loadSiteState read notes", () => {
  const noteMd = noteText("2026-12-16", "GraphQL 里的小笺");
  const noteEntry = { name: "20261216-1730.md", object: { text: noteMd } };

  it("getSiteStateGraphQL returns sorted notes and broken note files", async () => {
    const api = "/repos/student/student.github.io";
    const texts: Record<string, string> = {
      "sha-1": noteMd,
      "sha-2": noteText("2026-12-15", "更早"),
      "sha-3": "---\ndate: [broken\n---\n",
      "sha-p": "{}",
      "sha-o": "{}",
    };
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === `${api}/git/ref/heads/main`) return { body: { object: { sha: "head1" } } };
      if (call.path === `${api}/git/trees/head1?recursive=1`) {
        return {
          body: {
            tree: [
              { path: "src/content/notes/20261216-1730.md", type: "blob", sha: "sha-1" },
              { path: "src/content/notes/20261215-0900.md", type: "blob", sha: "sha-2" },
              { path: "src/content/notes/bad.md", type: "blob", sha: "sha-3" },
              { path: "src/data/profile.json", type: "blob", sha: "sha-p" },
              { path: "src/data/site.json", type: "blob", sha: "sha-o" },
            ],
          },
        };
      }
      if (call.path === "/graphql") {
        const vars = (call.body as { variables?: Record<string, string> }).variables ?? {};
        const repository: Record<string, { text: string; isBinary: boolean }> = {};
        for (const [key, sha] of Object.entries(vars)) {
          if (!key.startsWith("s")) continue;
          repository[`b${key.slice(1)}`] = { text: texts[sha] ?? "{}", isBinary: false };
        }
        return { body: { data: { repository } } };
      }
      return { status: 404, body: {} };
    });
    const state = await getSiteStateGraphQL(gh, notesSite, null);
    expect(state?.notes.map((item) => item.slug)).toEqual(["20261216-1730", "20261215-0900"]);
    expect(state?.broken?.[0]?.path).toBe("src/content/notes/bad.md");
    const graphqlCall = calls.find((call) => call.path === "/graphql");
    expect(graphqlCall).toBeTruthy();
  });

  it("loadSiteState parses notes only when enabled and falls back for custom notes dirs", async () => {
    const makeServer = (m: SiteManifest) => (call: { path: string; body: unknown }) => {
      if (call.path === "/graphql") {
        return {
          body: {
            data: {
              viewer: { login: "student", name: "Student", avatarUrl: "" },
              repository: {
                defaultBranchRef: { name: "main", target: { oid: "head1" } },
                manifest: { text: JSON.stringify(m) },
                profile: { text: "{}" },
                options: { text: "{}" },
                postsCanonical: { entries: [] },
                postsBlog: { entries: [] },
                projects: { entries: [] },
                notes: { entries: [noteEntry] },
              },
            },
          },
        };
      }
      if (call.path.startsWith("/repos/student/student.github.io/actions/runs")) {
        return { body: { workflow_runs: [] } };
      }
      return { status: 404, body: {} };
    };

    const enabled = await loadSiteState(makeGitHub(makeServer(notesManifest)).gh, "student", "student.github.io");
    expect(enabled?.state.notes.map((item) => item.slug)).toEqual(["20261216-1730"]);

    const old = await loadSiteState(makeGitHub(makeServer(manifest)).gh, "student", "student.github.io");
    expect(old?.state.notes).toEqual([]);

    const custom = await loadSiteState(
      makeGitHub(
        makeServer({ ...notesManifest, content: { ...notesManifest.content, notes: "content/journal" } }),
      ).gh,
      "student",
      "student.github.io",
    );
    expect(custom).toBeNull();
  });
});
