import { describe, expect, it } from "vitest";
import { applyTheme, getSite, migrateContentChanges } from "../src/site";
import { toBase64 } from "../src/github";
import { getThemeManifest } from "../src/themes";
import { serializeNote } from "../src/content";
import type { Site, SiteManifest } from "../src/types";
import { makeGitHub, manifest, site } from "./helpers";

const b64 = (text: string) => toBase64(text);
const noteMd = serializeNote({ slug: "20261216-1730", date: "2026-12-16", tags: ["课堂"], body: "旧小笺" });

const notesManifest: SiteManifest = {
  ...manifest,
  id: "fuwari",
  content: { ...manifest.content, notes: "src/content/notes" },
  capabilities: { catalog: 1, provides: ["katex", "notes"] },
};

const oldCactusManifest: SiteManifest = {
  ...manifest,
  id: "cactus",
  name: "Astro Cactus",
  capabilities: { catalog: 1, provides: ["katex"] },
};

const notesSite: Site = { ...site, repo: "site", url: "https://student.github.io/site/", isUserSite: false, manifest: notesManifest };

function graphqlState(notesText: string, contents: { name: string; text: string }[]) {
  return {
    data: {
      repository: {
        ref: { target: { oid: "head1" } },
        profile: { text: JSON.stringify({ name: "Student", tagline: "", avatar: "", bio: "", email: "", social: [] }) },
        options: { text: "{}" },
        posts: {
          entries: [{ name: "hello.md", object: { text: "---\ntitle: \"Hi\"\npublished: 2026-01-01\ndescription: \"\"\ntags: []\ncover: \"\"\n---\nBody" } }],
        },
        projects: { entries: [] },
        notes: { entries: contents.map((entry) => ({ name: entry.name, object: { text: entry.text } })) },
      },
    },
  };
}

function themeServer(options: {
  themeId: string;
  targetManifest: SiteManifest;
  themeFiles: { path: string; content: string }[];
  repoTree: { path: string; sha: string }[];
  notes?: { name: string; text: string }[];
  blobHandler?: (sha: string) => string | null;
}) {
  const themeFiles = options.themeFiles;
  const reg = {
    themes: [
      { id: "fuwari", name: "Fuwari", dir: "themes/fuwari" },
      { id: "cactus", name: "Astro Cactus", dir: "themes/cactus" },
      { id: "journal", name: "Journal", dir: "themes/journal" },
    ],
  };
  const blobShaByPath = new Map(themeFiles.map((file, index) => [file.path, `tb${index}`]));
  let commitTree: { path: string; sha: string | null }[] = [];

  return (call: { method: string; path: string; body: unknown }) => {
    const path = call.path;
    if (path === "/graphql") return { body: graphqlState(noteMd, options.notes ?? []) };
    if (path.startsWith(`/repos/student/site/actions/runs`)) return { body: { workflow_runs: [] } };
    if (path.startsWith("/repos/themes/themes/contents/themes.json")) {
      return { body: { content: b64(JSON.stringify(reg)), type: "file" } };
    }
    if (path.startsWith("/repos/themes/themes/git/trees/main")) {
      return {
        body: {
          tree: Object.entries(
            Object.fromEntries(
              ["fuwari", "cactus", "journal"].map((id) => {
                const prefix = `themes/${id}/`;
                const entries = themeFiles.map((file, index) => ({
                  path: `${prefix}${file.path}`,
                  type: "blob",
                  sha: `tb${index}`,
                }));
                return [id, entries];
              }),
            ),
          ).flatMap(([, entries]) => entries),
        },
      };
    }
    const blobMatch = path.match(/^\/repos\/themes\/themes\/git\/blobs\/tb(\d+)$/);
    if (blobMatch) {
      const file = themeFiles[Number(blobMatch[1])]!;
      return { body: { content: b64(file.content) } };
    }
    if (path === "/repos/student/site/git/trees/main?recursive=1") {
      return { body: { tree: options.repoTree.map((entry) => ({ ...entry, type: "blob" })) } };
    }
    const repoBlob = path.match(/^\/repos\/student\/site\/git\/blobs\/([^/?]+)$/);
    if (repoBlob && options.blobHandler) {
      const content = options.blobHandler(repoBlob[1]!);
      if (content !== null) return { body: { content: b64(content) } };
    }
    if (path === "/repos/student/site/git/ref/heads/main") return { body: { object: { sha: "p1" } } };
    if (path === "/repos/student/site/git/commits/p1") return { body: { sha: "p1", tree: { sha: "t0" } } };
    if (path === "/repos/student/site/git/blobs") return { body: { sha: "newblob" } };
    if (path === "/repos/student/site/git/trees") {
      commitTree = (call.body as { tree: { path: string; sha: string | null }[] }).tree;
      return { body: { sha: "t1" } };
    }
    if (path === "/repos/student/site/git/commits") return { body: { sha: "c1" } };
    if (path === "/repos/student/site/git/refs/heads/main") return { body: {} };
    if (path.startsWith("/repos/student/site/contents/.site.json")) {
      return { body: { content: b64(JSON.stringify(options.targetManifest)), type: "file" } };
    }
    return { status: 404, body: { message: "not found" } };
  };
}

describe("theme switch note protection", () => {
  it("preserves src/content/notes when switching to a theme without notes support", async () => {
    const server = themeServer({
      themeId: "cactus",
      targetManifest: oldCactusManifest,
      themeFiles: [
        { path: ".site.json", content: JSON.stringify(oldCactusManifest) },
        { path: "astro.config.mjs", content: "export default { cactus: true }" },
        { path: "src/data/site.json", content: "{}" },
      ],
      repoTree: [
        { path: ".site.json", sha: "m0" },
        { path: "astro.config.mjs", sha: "oldconfig" },
        { path: "src/content/notes/20261216-1730.md", sha: "note1" },
        { path: "src/content/posts/hello.md", sha: "post1" },
        { path: "src/data/profile.json", sha: "prof1" },
      ],
      notes: [{ name: "20261216-1730.md", text: noteMd }],
    });
    const { gh, calls } = makeGitHub(server);
    const next = await applyTheme(gh, notesSite, { themes: { owner: "themes", repo: "themes" }, themeId: "cactus" });
    expect(next.manifest.id).toBe("cactus");

    const treeCall = calls.find(
      (call) => call.method === "POST" && call.path === "/repos/student/site/git/trees",
    );
    const entries = (treeCall?.body as { tree: { path: string; sha: string | null }[] }).tree;
    expect(entries.some((entry) => entry.path.startsWith("src/content/notes/"))).toBe(false);
    expect(entries.some((entry) => entry.path === ".site.json" && entry.sha !== null)).toBe(true);
    expect(entries.some((entry) => entry.path === "astro.config.mjs" && entry.sha !== null)).toBe(true);
  });

  it("migrates notes byte-for-byte when both themes declare different notes directories", async () => {
    const journalManifest: SiteManifest = {
      ...notesManifest,
      id: "journal",
      content: { ...notesManifest.content, notes: "src/content/journal" },
    };
    const server = themeServer({
      themeId: "journal",
      targetManifest: journalManifest,
      themeFiles: [
        { path: ".site.json", content: JSON.stringify(journalManifest) },
        { path: "src/data/site.json", content: "{}" },
        { path: "src/content/journal/starter.md", content: "---\ndate: 2026-01-01\n---\nstarter" },
      ],
      repoTree: [
        { path: ".site.json", sha: "m0" },
        { path: "src/content/notes/20261216-1730.md", sha: "note1" },
        { path: "src/data/profile.json", sha: "prof1" },
      ],
      notes: [{ name: "20261216-1730.md", text: noteMd }],
      blobHandler: (sha) => (sha === "note1" ? noteMd : null),
    });
    const { gh, calls } = makeGitHub(server);
    await applyTheme(gh, notesSite, { themes: { owner: "themes", repo: "themes" }, themeId: "journal" });

    const treeCall = calls.find(
      (call) => call.method === "POST" && call.path === "/repos/student/site/git/trees",
    );
    const entries = (treeCall?.body as { tree: { path: string; sha: string | null }[] }).tree;
    const byPath = new Map(entries.map((entry) => [entry.path, entry.sha]));
    expect(byPath.get("src/content/journal/20261216-1730.md")).not.toBeNull();
    expect(byPath.has("src/content/journal/20261216-1730.md")).toBe(true);
    expect(byPath.get("src/content/notes/20261216-1730.md")).toBeNull();
    expect(byPath.has("src/content/journal/starter.md")).toBe(false);

    const noteBlob = calls.find(
      (call) =>
        call.method === "POST" &&
        call.path === "/repos/student/site/git/blobs" &&
        (call.body as { content: string }).content === b64(noteMd),
    );
    expect(noteBlob).toBeTruthy();
  });

  it("rejects a target manifest that declares notes without content.notes", async () => {
    const invalidManifest: SiteManifest = {
      ...manifest,
      id: "cactus",
      capabilities: { catalog: 1, provides: ["notes"] },
    };
    const server = themeServer({
      themeId: "cactus",
      targetManifest: invalidManifest,
      themeFiles: [
        { path: ".site.json", content: JSON.stringify(invalidManifest) },
        { path: "src/data/site.json", content: "{}" },
      ],
      repoTree: [{ path: ".site.json", sha: "m0" }],
      notes: [],
    });
    const { gh } = makeGitHub(server);
    await expect(
      applyTheme(gh, notesSite, { themes: { owner: "themes", repo: "themes" }, themeId: "cactus" }),
    ).rejects.toMatchObject({ code: "invalid_manifest" });
  });

  it("rejects a non-string content.notes on the target manifest with invalid_manifest", async () => {
    const invalidManifest = {
      ...oldCactusManifest,
      content: { ...oldCactusManifest.content, notes: 123 },
      capabilities: { catalog: 1, provides: ["notes"] },
    } as unknown as SiteManifest;
    const server = themeServer({
      themeId: "cactus",
      targetManifest: invalidManifest,
      themeFiles: [
        { path: ".site.json", content: JSON.stringify(invalidManifest) },
        { path: "src/data/site.json", content: "{}" },
      ],
      repoTree: [{ path: ".site.json", sha: "m0" }],
      notes: [],
    });
    const { gh } = makeGitHub(server);
    await expect(
      applyTheme(gh, notesSite, { themes: { owner: "themes", repo: "themes" }, themeId: "cactus" }),
    ).rejects.toMatchObject({ code: "invalid_manifest" });
  });

  it("migrateContentChanges moves notes only when old and new dirs are both declared", async () => {
    const { gh } = makeGitHub((call) => {
      if (call.path.endsWith("/git/blobs/noteSha")) {
        return { body: { content: toBase64("note bytes") } };
      }
      return { status: 404, body: {} };
    });
    const changes = await migrateContentChanges(
      gh,
      notesSite,
      {
        posts: [],
        projects: [],
        profile: { name: "S", tagline: "", avatar: "", bio: "", email: "", social: [] },
        notes: [{ slug: "20261216-1730", date: "2026-12-16", tags: [], body: "old" }],
      },
      { ...notesManifest.content, notes: "src/content/journal" },
      [{ path: "src/content/notes/20261216-1730.md", sha: "noteSha" }],
    );
    expect(changes).toContainEqual({ path: "src/content/notes/20261216-1730.md", content: null });
    expect(changes.some((change) => change.path === "src/content/journal/20261216-1730.md")).toBe(true);

    const preserved = await migrateContentChanges(
      gh,
      notesSite,
      {
        posts: [],
        projects: [],
        profile: { name: "S", tagline: "", avatar: "", bio: "", email: "", social: [] },
        notes: [],
      },
      { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" },
      [{ path: "src/content/notes/20261216-1730.md", sha: "noteSha" }],
    );
    expect(preserved.some((change) => change.path.startsWith("src/content/notes/"))).toBe(false);
  });
});

describe("REST fallback reads notes", () => {
  it("getSite reads note files when GraphQL fails", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === "/graphql") return { status: 500, body: { message: "graphql down" } };
      if (call.path.startsWith("/repos/student/site/actions/runs")) return { body: { workflow_runs: [] } };
      if (call.path === "/repos/student/site/git/ref/heads/main") return { body: { object: { sha: "head1" } } };
      if (call.path.startsWith("/repos/student/site/contents/src/data/profile.json")) {
        return { body: { content: b64(JSON.stringify({ name: "Student" })), type: "file" } };
      }
      if (call.path.startsWith("/repos/student/site/contents/src/data/site.json")) {
        return { body: { content: b64("{}"), type: "file" } };
      }
      if (call.path.split("?")[0] === "/repos/student/site/contents/src/content/posts") return { body: [] };
      if (call.path.split("?")[0] === "/repos/student/site/contents/src/content/projects") return { body: [] };
      if (call.path.split("?")[0] === "/repos/student/site/contents/src/content/notes") {
        return {
          body: [{ name: "20261216-1730.md", path: "src/content/notes/20261216-1730.md", type: "file" }],
        };
      }
      if (call.path.includes("/contents/src/content/notes/20261216-1730.md")) {
        return { body: { content: b64(noteMd), type: "file" } };
      }
      return { status: 404, body: {} };
    });

    const state = await getSite(gh, notesSite);
    expect(state.notes).toEqual([{ slug: "20261216-1730", date: "2026-12-16", tags: ["课堂"], body: "旧小笺" }]);
    expect(calls.some((call) => call.path.includes("src/content/notes"))).toBe(true);
    expect(state.headSha).toBe("head1");
  });
});

describe("getThemeManifest preflight", () => {
  it("reads only the target theme manifest for the notes switch guard", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/themes/themes/contents/themes.json")) {
        return { body: { content: toBase64(JSON.stringify({ themes: [{ id: "cactus", name: "Cactus", dir: "themes/cactus" }] })) } };
      }
      if (call.path.startsWith("/repos/themes/themes/contents/themes/cactus/.site.json")) {
        return { body: { content: toBase64(JSON.stringify(oldCactusManifest)), type: "file" } };
      }
      return { status: 404, body: {} };
    });
    const manifest = await getThemeManifest(gh, "themes", "themes", "cactus");
    expect(manifest.id).toBe("cactus");
    expect(calls.every((call) => call.method === "GET")).toBe(true);
    expect(calls).toHaveLength(2);
    await expect(getThemeManifest(gh, "themes", "themes", "missing")).rejects.toMatchObject({
      code: "template_unavailable",
    });
  });
});
