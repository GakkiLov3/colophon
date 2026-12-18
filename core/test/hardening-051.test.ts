import { describe, expect, it } from "vitest";
import { parsePost, parseProfile, serializePost, serializeProfile } from "../src/content";
import type { Post, Profile, Site, SiteManifest, SiteState } from "../src/types";
import { applyOptionPatch, prepareOptionsUpdate, validateOptions } from "../src/options";
import { validateSiteState } from "../src/agent";
import { validateIdentityAndMenu } from "../src/options";

const manifest: SiteManifest = {
  id: "fuwari",
  name: "Fuwari",
  build: { packageManager: "pnpm", node: "24", command: "pnpm build", output: "dist" },
  content: { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" },
  postFields: ["title"],
  routes: [{ path: "/", label: "Home" }, { path: "/posts/", label: "Posts" }],
  languages: ["zh_CN", "en"],
  options: [
    { key: "themeColorHue", label: "Hue", type: "number", default: 250, min: 0, max: 360 },
    { key: "postsPerPage", label: "Per page", type: "number", default: 8, min: 1, max: 50 },
    { key: "features.rss", label: "RSS", type: "boolean", default: true },
    { key: "features.katex", label: "KaTeX", type: "boolean", default: true },
  ],
};

describe("site.json option hardening (0.5.1)", () => {
  it("accepts every current site-level setting and preserves hidden theme option values", () => {
    const options = {
      lang: "en",
      shareImage: "/uploads/shared.png",
      identity: { logo: "/uploads/logo.png", favicon: "", footer: "© 2026" },
      menu: [{ label: "Posts", href: "/posts/" }],
      features: { rss: false, katex: true, robots: false },
      banner: { src: "", position: "top" },
      analytics: { id: "my-site-1", showOnSite: false },
      verification: { google: "g", bing: "b" },
      themeColorHue: 120,
      postsPerPage: 10,
    };
    expect(validateOptions(options, manifest)).toEqual([]);
    expect(validateIdentityAndMenu(options, manifest)).toEqual([]);
  });

  it("rejects unknown keys and credential-like fields anywhere in site.json", () => {
    const issues = validateOptions(
      {
        totallyUnknown: "x",
        analytics: { id: "abc", key: "SUPER-SECRET" },
        identity: { footer: "ok", token: "secret" },
        features: { rss: true, extra: 1 },
        menu: [{ label: "Home", href: "/", secret: "nope" }],
      },
      manifest,
    );
    const codes = issues.map((issue) => issue.code);
    expect(codes).toContain("option_unknown");
    expect(codes).toContain("secret_field");
    const paths = issues.map((issue) => issue.path);
    expect(paths).toContain("site.json#analytics.key");
    expect(paths).toContain("site.json#identity.token");
    expect(paths).toContain("site.json#totallyUnknown");
    expect(paths).toContain("site.json#features.extra");
    const menu = validateIdentityAndMenu(
      { menu: [{ label: "Home", href: "/", key: "nope" }] },
      manifest,
    );
    expect(menu[0]).toMatchObject({ code: "secret_field", path: "site.json#menu[0].key" });
  });

  it("rejects bad site setting shapes, URLs and analytics ids", () => {
    const invalid = {
        lang: "fr",
        shareImage: "javascript:alert(1)",
        features: { robots: "yes" },
        analytics: { id: "bad id!", showOnSite: "yes" },
        verification: { google: 42, bing: 43 },
        identity: [],
    };
    const issues = [
      ...validateOptions(invalid, manifest),
      ...validateIdentityAndMenu(invalid, manifest),
    ];
    const byPath = Object.fromEntries(issues.map((issue) => [issue.path, issue.code]));
    expect(byPath["site.json#lang"]).toBe("lang_unsupported");
    expect(byPath["site.json#shareImage"]).toBe("option_type");
    expect(byPath["site.json#features.robots"]).toBe("option_type");
    expect(byPath["site.json#analytics.id"]).toBe("option_type");
    expect(byPath["site.json#analytics.showOnSite"]).toBe("option_type");
    expect(byPath["site.json#verification.google"]).toBe("option_type");
    expect(byPath["site.json#identity"]).toBe("identity_invalid");
  });

  it("deep-merges nested patches and partial identity updates without dropping siblings", () => {
    const base = {
      identity: { logo: "/uploads/logo.png", favicon: "/uploads/fav.ico", footer: "old" },
      features: { rss: true, katex: true, robots: true },
      banner: { src: "/uploads/banner.png", position: "center" },
      themeColorHue: 250,
    };
    const next = applyOptionPatch(base, {
      identity: { footer: "new" },
      features: { rss: false },
      banner: { src: "" },
      themeColorHue: 120,
    });
    expect(next).toEqual({
      identity: { logo: "/uploads/logo.png", favicon: "/uploads/fav.ico", footer: "new" },
      features: { rss: false, katex: true, robots: true },
      banner: { src: "", position: "center" },
      themeColorHue: 120,
    });
    const logoCleared = applyOptionPatch(base, { identity: { logo: "" } });
    expect(logoCleared.identity).toEqual({ favicon: "/uploads/fav.ico", footer: "old" });
    expect(applyOptionPatch(base, { identity: null })).not.toHaveProperty("identity");
  });

  it("uses the same whitelist in prepareOptionsUpdate and rejects secrets or unknown keys", () => {
    const prepared = prepareOptionsUpdate(manifest, { themeColorHue: 200, identity: { logo: "/uploads/a.png" } }, {
      identity: { footer: "© 2026" },
      "features.rss": false,
    });
    expect(prepared.issues).toEqual([]);
    expect(prepared.options).toEqual({
      themeColorHue: 200,
      identity: { logo: "/uploads/a.png", footer: "© 2026" },
      features: { rss: false },
    });
    const bad = prepareOptionsUpdate(manifest, {}, { analytics: { id: "abc", key: "nope" }, unknown: 1 });
    expect(bad.issues.some((issue) => issue.code === "secret_field")).toBe(true);
    expect(bad.issues.some((issue) => issue.code === "option_unknown")).toBe(true);
    const lang = prepareOptionsUpdate(manifest, {}, { lang: "fr" });
    expect(lang.issues.some((issue) => issue.code === "lang_unsupported")).toBe(true);
  });

  it("catch forged option values in validateSiteState (used by MCP validate/publish)", () => {
    const site: Site = {
      isUserSite: true,
      owner: "student",
      repo: "my-site",
      url: "https://student.github.io/my-site/",
      branch: "main",
      manifest,
    };
    const state: SiteState = {
      site,
      profile: { name: "Demo", tagline: "", avatar: "", bio: "", email: "", social: [] },
      posts: [],
      projects: [],
      notes: [],
      options: { analytics: { id: "abc", key: "SUPER-SECRET" }, totallyUnknown: "x" },
      lastRun: null,
    };
    const issues = validateSiteState(state);
    expect(issues.some((issue) => issue.code === "secret_field" && issue.path === "site.json#analytics.key")).toBe(true);
    expect(issues.some((issue) => issue.code === "option_unknown" && issue.path === "site.json#totallyUnknown")).toBe(true);
  });
});

describe("canonical hidden theme options (0.5.2)", () => {
  const sphereLike: SiteManifest = {
    ...manifest,
    id: "sphere",
    options: (manifest.options ?? []).filter(
      (option) => !["themeColorHue", "postsPerPage", "features.katex"].includes(option.key),
    ),
  };

  it("validates hidden values even when the current theme does not declare them", () => {
    expect(
      validateOptions(
        { themeColorHue: 180, banner: { src: "/uploads/hero.png", position: "center" }, features: { katex: false } },
        sphereLike,
      ),
    ).toEqual([]);
    expect(validateOptions({ banner: { src: "", position: "bottom" } }, sphereLike)).toEqual([]);

    const issues = validateOptions(
      {
        themeColorHue: 400,
        postsPerPage: 8.5,
        features: { rss: true, katex: "yes" },
        banner: { src: "javascript:alert(1)", position: "side" },
      },
      sphereLike,
    );
    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: "site.json#themeColorHue", code: "option_range" }),
        expect.objectContaining({ path: "site.json#postsPerPage", code: "option_type" }),
        expect.objectContaining({ path: "site.json#features.katex", code: "option_type" }),
        expect.objectContaining({ path: "site.json#banner.src", code: "option_type" }),
        expect.objectContaining({ path: "site.json#banner.position", code: "option_type" }),
      ]),
    );
    expect(issues.filter((issue) => issue.path === "site.json#features.rss")).toEqual([]);
  });

  it("rejects wrong hidden types and out-of-range numbers", () => {
    const issues = validateOptions(
      { themeColorHue: "250", postsPerPage: 0, banner: { src: 42 } },
      sphereLike,
    );
    const byPath = Object.fromEntries(issues.map((issue) => [issue.path, issue.code]));
    expect(byPath["site.json#themeColorHue"]).toBe("option_type");
    expect(byPath["site.json#postsPerPage"]).toBe("option_range");
    expect(byPath["site.json#banner.src"]).toBe("option_type");
    expect(validateOptions({ postsPerPage: 51 }, sphereLike)[0]).toMatchObject({ code: "option_range" });
  });
});

describe("lossless frontmatter/profile extras (0.5.1)", () => {
  it("round-trips unknown post frontmatter like draft/pinned/custom fields while updating contract fields", () => {
    const raw = `---\ntitle: "Old"\npublished: 2026-12-01\ndescription: "Desc"\ntags: ["a"]\ncover: ""\ndraft: true\npinned: false\ncustomField:\n  nested: 1\n---\n\nOld body.\n`;
    const post = parsePost("old", raw);
    expect(post.extra).toEqual({ draft: true, pinned: false, customField: { nested: 1 } });
    const updated: Post = { ...post, title: "New", tags: ["b"] };
    const serialized = serializePost(updated);
    expect(serialized).toContain("title: \"New\"");
    expect(serialized).toContain('tags: ["b"]');
    expect(serialized).toContain("draft: true");
    expect(serialized).toContain("customField:");
    const parsed = parsePost("old", serialized);
    expect(parsed).toMatchObject({ title: "New", published: "2026-12-01", tags: ["b"], body: "Old body." });
    expect(parsed.extra).toEqual({ draft: true, pinned: false, customField: { nested: 1 } });
    expect(serialized.match(/^title:/gm)).toHaveLength(1);
  });

  it("round-trips unknown profile JSON fields without overwriting known ones", () => {
    const raw = JSON.stringify({ name: "Demo", tagline: "Hi", avatar: "", bio: "B", email: "", social: [], customKey: "keep", nested: { ok: true } });
    const profile = parseProfile(raw);
    expect(profile.extra).toEqual({ customKey: "keep", nested: { ok: true } });
    const updated: Profile = { ...profile, tagline: "New" };
    const parsed = parseProfile(serializeProfile(updated));
    expect(parsed).toMatchObject({ name: "Demo", tagline: "New", bio: "B" });
    expect(parsed.extra).toEqual({ customKey: "keep", nested: { ok: true } });
  });
});
