import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getSiteActivity } from "../src/activity";
import { deleteAgentChange } from "../src/agent";
import { applyPendingChanges, serializeNote, serializePost, splitFrontmatter } from "../src/content";
import { CoreError } from "../src/errors";
import { CORE_VERSION } from "../src/github";
import { loadSiteState } from "../src/graphql-site";
import { prepareOptionsUpdate, validateOptions, writeOption } from "../src/options";
import { validateImagePayload } from "../src/publish";
import { applyThemeWithResult } from "../src/site";
import { getThemeFiles } from "../src/themes";
import type { Site, SiteManifest, SiteState } from "../src/types";
import { validatePost, validateProject } from "../src/validate";
import { makeGitHub } from "./helpers";

const manifest: SiteManifest = {
  id: "fuwari",
  name: "Fuwari",
  build: { packageManager: "pnpm", node: "22", command: "pnpm build", output: "dist" },
  content: {
    posts: "src/content/posts",
    projects: "src/content/projects",
    notes: "src/content/notes",
    profile: "src/data/profile.json",
  },
  postFields: ["title", "published", "description", "tags", "cover"],
  capabilities: { provides: ["notes"] },
  options: [
    { key: "banner.image", label: "Banner", type: "image", default: "", requires: "banner" },
  ],
};

const site: Site = {
  owner: "alice",
  repo: "alice.github.io",
  branch: "main",
  url: "https://alice.github.io/",
  isUserSite: true,
  manifest,
};

function encodeBytes(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

describe("1.0.2 core audit regressions", () => {
  it("exports CORE_VERSION matching core/package.json", () => {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };
    expect(CORE_VERSION).toBe(pkg.version);
  });

  it("maps GraphQL RATE_LIMITED errors to rate_limited and stops REST storms in getThemeFiles", async () => {
    let restBlobCalls = 0;
    const { gh } = makeGitHub((call) => {
      if (call.path.includes("/git/trees/")) {
        return {
          body: {
            tree: [{ path: "themes/fuwari/index.astro", type: "blob", sha: "sha1" }],
          },
        };
      }
      if (call.path === "/graphql") {
        return {
          body: { errors: [{ type: "RATE_LIMITED", message: "API rate limit already exceeded" }] },
        };
      }
      if (call.path.includes("/git/blobs/")) {
        restBlobCalls += 1;
        return { body: { content: btoa("hello") } };
      }
      return { status: 404, body: {} };
    });

    await expect(getThemeFiles(gh, "GakkiLov3", "colophon-themes", "themes/fuwari")).rejects.toMatchObject({
      code: "rate_limited",
    });
    expect(restBlobCalls).toBe(0);
  });

  it("rejects empty translation bodies in validatePost and validateProject", () => {
    const postIssues = validatePost({
      slug: "hello",
      title: "Hello",
      published: "2026-12-30",
      description: "",
      tags: [],
      cover: "",
      body: "Main body",
      lang: "zh_CN",
      translations: { en: { title: "Hello EN", description: "", body: "   " } },
    });
    expect(postIssues.some((i) => i.code === "post_empty" && i.path.includes("hello.en.md"))).toBe(true);

    const projIssues = validateProject({
      slug: "demo",
      title: "Demo",
      cover: "",
      link: "",
      description: "",
      order: 1,
      body: "Main project",
      lang: "zh_CN",
      translations: { en: { title: "Demo EN", description: "", body: "" } },
    });
    expect(projIssues.some((i) => i.code === "project_empty" && i.path.includes("demo.en.md"))).toBe(true);
  });

  it("hardens AVIF magic-byte boxSize parsing against signed overflow and forged trailers", () => {
    // Valid minimal 20-byte ftyp box with major brand "avif"
    const valid = new Uint8Array(20);
    valid[3] = 20;
    valid.set([0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66], 4); // ftypavif
    expect(validateImagePayload("ok.avif", encodeBytes(valid)).ext).toBe("avif");

    // Forged boxSize = 0 with "avif" smuggled at offset 20
    const zeroBox = new Uint8Array(24);
    zeroBox.set([0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d], 4); // ftypisom
    zeroBox.set([0x61, 0x76, 0x69, 0x66], 20);
    expect(() => validateImagePayload("bad.avif", encodeBytes(zeroBox))).toThrow(CoreError);

    // Negative signed 32-bit boxSize (0x80000020)
    const highBit = new Uint8Array(24);
    highBit[0] = 0x80;
    highBit[3] = 24;
    highBit.set([0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66], 4);
    expect(() => validateImagePayload("high.avif", encodeBytes(highBit))).toThrow(CoreError);
  });

  it("prunes fixed or deleted broken paths in applyPendingChanges", () => {
    const state: SiteState = {
      site,
      profile: { name: "Alice", tagline: "", avatar: "", bio: "", email: "", social: [] },
      posts: [],
      projects: [],
      notes: [],
      options: {},
      lastRun: null,
      broken: [
        { path: "src/content/posts/bad.md", reason: "YAML error" },
        { path: "src/content/posts/other.md", reason: "YAML error" },
      ],
    };
    const next = applyPendingChanges(state, [{ path: "src/content/posts/bad.md", content: null }]);
    expect(next.broken).toEqual([{ path: "src/content/posts/other.md", reason: "YAML error" }]);
  });

  it("safely serializes dates and rejects array frontmatter in splitFrontmatter", () => {
    const arr = splitFrontmatter("---\n- one\n- two\n---\nbody");
    expect(arr.data).toEqual({});
    expect(arr.body).toBe("body");

    const postMd = serializePost({
      slug: "x",
      title: "T",
      published: "2026-12-30\ninjected: true",
      description: "",
      tags: [],
      cover: "",
      body: "Body",
      extra: { title: "shadowed", custom: 1 },
    });
    expect(postMd).toContain('published: "2026-12-30\\ninjected: true"');
    expect(postMd).not.toContain("\ninjected: true");
    expect(postMd).not.toContain("shadowed");
    expect(postMd).toContain("custom: 1");

    const noteMd = serializeNote({ slug: "n", date: "2026-12-30\nevil: 1", body: "Hi" });
    expect(noteMd).toContain('date: "2026-12-30\\nevil: 1"');
  });

  it("hardens options validation against empty/dot keys, array corruption, bad lang and unsafe unsupported image", () => {
    expect(() => prepareOptionsUpdate(manifest, {}, { "": "x" })).toThrow(CoreError);
    expect(() => prepareOptionsUpdate(manifest, {}, { "...": "x" })).toThrow(CoreError);

    const arrWritten = writeOption({ list: [1, 2] }, "list.nested", "v");
    expect(arrWritten.list).toEqual({ nested: "v" });

    const badLang = prepareOptionsUpdate(manifest, {}, { lang: "not a locale!!" });
    expect(badLang.issues.some((i) => i.code === "option_type" && i.path === "site.json#lang")).toBe(true);

    const unsafeUnsupported = validateOptions({ banner: { image: "javascript:alert(1)" } }, manifest);
    expect(unsafeUnsupported.some((i) => i.code === "option_image")).toBe(true);
  });

  it("defaults expectedParentSha to state.headSha in applyThemeWithResult to catch concurrent commits", async () => {
    let headCall = 0;
    const { gh } = makeGitHub((call) => {
      if (call.path.includes("/contents/themes.json")) {
        return {
          body: { content: btoa(JSON.stringify({ themes: [{ id: "fuwari", name: "Fuwari", dir: "themes/fuwari" }] })) },
        };
      }
      if (call.path === "/repos/alice/alice.github.io/git/ref/heads/main") {
        headCall += 1;
        return { body: { object: { sha: headCall === 1 ? "head-old" : "head-moved" } } };
      }
      if (call.path.startsWith("/repos/alice/alice.github.io/git/trees/")) {
        return { body: { tree: [{ path: ".site.json", type: "blob", sha: "m1" }] } };
      }
      if (call.path.startsWith("/repos/GakkiLov3/colophon-themes/git/trees/")) {
        return { body: { tree: [{ path: "themes/fuwari/.site.json", type: "blob", sha: "tm1" }] } };
      }
      if (call.path === "/graphql") {
        return {
          body: {
            data: {
              repository: { b0: { text: JSON.stringify(manifest), isBinary: false } },
            },
          },
        };
      }
      if (call.path.includes("/actions/")) return { body: { workflow_runs: [], workflows: [] } };
      return { status: 404, body: {} };
    });

    await expect(
      applyThemeWithResult(gh, site, {
        themes: { owner: "GakkiLov3", repo: "colophon-themes" },
        themeId: "fuwari",
      }),
    ).rejects.toMatchObject({ code: "commit_conflict" });
  });

  it("falls back to REST blob in loadSiteState when GraphQL blob omits text but includes oid", async () => {
    const bigPost = "---\ntitle: \"Big\"\npublished: 2026-12-30\ndescription: \"\"\ntags: []\ncover: \"\"\n---\n\nLarge body\n";
    const { gh } = makeGitHub((call) => {
      if (call.path === "/graphql") {
        return {
          body: {
            data: {
              viewer: { login: "alice", name: "Alice", avatarUrl: "" },
              repository: {
                isArchived: false,
                defaultBranchRef: { name: "main", target: { oid: "head1" } },
                manifest: { text: JSON.stringify(manifest) },
                profile: { oid: "p1", text: JSON.stringify({ name: "Alice", tagline: "", avatar: "", bio: "", email: "", social: [] }), isBinary: false },
                options: { oid: "o1", text: "{}", isBinary: false },
                postsCanonical: {
                  entries: [{ name: "big.md", object: { oid: "blob-big", text: null, isBinary: false } }],
                },
                postsBlog: null,
                projects: { entries: [] },
                notes: { entries: [] },
              },
            },
          },
        };
      }
      if (call.path === "/repos/alice/alice.github.io/git/blobs/blob-big") {
        return { body: { content: btoa(bigPost), encoding: "base64" } };
      }
      if (call.path.includes("/actions/")) return { body: { workflow_runs: [], workflows: [] } };
      return { status: 404, body: {} };
    });

    const loaded = await loadSiteState(gh, "alice", "alice.github.io");
    expect(loaded?.state.posts.map((p) => p.slug)).toEqual(["big"]);
    expect(loaded?.state.broken).toEqual([]);
  });

  it("freezes authorized delete changes and validates activity date bounds", async () => {
    const del = deleteAgentChange(manifest, "post", "hello");
    expect(Object.isFrozen(del)).toBe(true);

    const { gh } = makeGitHub(() => ({ status: 404, body: {} }));
    await expect(getSiteActivity(gh, site, { now: new Date(Number.NaN) })).rejects.toMatchObject({
      code: "invalid_input",
    });
    await expect(getSiteActivity(gh, site, { days: -5 })).rejects.toMatchObject({
      code: "invalid_input",
    });
  });
});
