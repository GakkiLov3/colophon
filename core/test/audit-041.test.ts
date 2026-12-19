import { describe, expect, it } from "vitest";
import { CoreError } from "../src/errors";
import { toBase64 } from "../src/github";
import { normalizeLangOption, validateIdentityAndMenu, validateOptions, writeOption } from "../src/options";
import { applyTheme, createSite, readManifest, updateOptions } from "../src/site";
import { planRollback, rollbackTo } from "../src/history";
import { uploadImage } from "../src/publish";
import { loadSiteState } from "../src/graphql-site";
import { validatePost, validateProfile, validateProject, validateManifest, parseManifestText, parseManifestValue } from "../src/validate";
import { isSafeAssetUrl, isSafeLinkUrl } from "../src/url";
import { makeGitHub, manifest, site } from "./helpers";

const b64 = (text: string) => btoa(text);
const blankPost = {
  slug: "hello-world",
  title: "Hello",
  published: "2026-12-16",
  description: "",
  tags: [],
  cover: "",
  body: "Body",
};
const blankProject = {
  slug: "demo",
  title: "Demo",
  cover: "",
  link: "",
  description: "",
  order: 1,
  body: "Body",
};
const blankProfile = { name: "A", tagline: "", avatar: "", bio: "", email: "", social: [] };

describe("URL whitelist and validation", () => {
  it("accepts http(s), root-relative paths and (only for links) mailto", () => {
    expect(isSafeAssetUrl("/uploads/a.png")).toBe(true);
    expect(isSafeAssetUrl(" https://cdn.example/a.png ")).toBe(true);
    expect(isSafeAssetUrl("mailto:a@b.co")).toBe(false);
    expect(isSafeLinkUrl("mailto:a@b.co")).toBe(true);
    expect(isSafeLinkUrl("/projects/demo/")).toBe(true);
    expect(isSafeLinkUrl("https://example.com/x")).toBe(true);
  });

  it("rejects protocol-relative, backslash, control characters and malformed URLs", () => {
    for (const bad of ["//evil.example/x.png", "/\\evil.example/x.png", "\\\\evil", "https://", "https:///x", "http:///x", "javascript:alert(1)", "data:text/html,x", "https://exa\nmple.com", "mailto:a@b.co", "example.com"]) {
      expect(isSafeAssetUrl(bad), bad).toBe(false);
    }
    for (const bad of ["//evil.example/", "/\\evil.example/", "mailto:not-an-address", "javascript:alert(1)", "data:x"]) {
      expect(isSafeLinkUrl(bad), bad).toBe(false);
    }
  });

  it("validates posts with strict calendar dates and safe URLs", () => {
    expect(validatePost({ ...blankPost, published: "2026-02-30" }).some((issue) => issue.code === "date_invalid")).toBe(true);
    expect(validatePost({ ...blankPost, published: "2025-02-29" }).some((issue) => issue.code === "date_invalid")).toBe(true);
    expect(validatePost({ ...blankPost, published: "2024-02-29" })).toEqual([]);
    expect(validatePost({ ...blankPost, cover: "//evil.example/x.png" }).some((issue) => issue.code === "image_invalid")).toBe(true);
    expect(validatePost({ ...blankPost, cover: "/\\evil.example/x.png" }).some((issue) => issue.code === "image_invalid")).toBe(true);
  });

  it("accepts allowed links and rejects unsafe images on projects and profile", () => {
    expect(validateProject({ ...blankProject, link: "mailto:a@b.co" })).toEqual([]);
    expect(validateProject({ ...blankProject, link: "/projects/demo/" })).toEqual([]);
    expect(validateProject({ ...blankProject, link: "/\\evil.example/" }).some((issue) => issue.code === "link_invalid")).toBe(true);
    expect(validateProject({ ...blankProject, cover: "//evil.example/x.png" }).some((issue) => issue.code === "image_invalid")).toBe(true);
    expect(validateProfile({ ...blankProfile, social: [{ name: "Email", url: "mailto:a@b.co" }] })).toEqual([]);
    expect(validateProfile({ ...blankProfile, social: [{ name: "GitHub", url: "/about/" }] })).toEqual([]);
    expect(validateProfile({ ...blankProfile, avatar: "/\\evil.example/x.png" }).some((issue) => issue.code === "image_invalid")).toBe(true);
  });

  it("validates numeric option bounds/step and image URLs", () => {
    const bounded = {
      ...manifest,
      options: [
        { key: "themeColorHue", label: "色相", type: "number" as const, default: 250, min: 0, max: 360, step: 1 },
        { key: "stepTen", label: "十步", type: "number" as const, default: 0, min: 0, max: 100, step: 10 },
        { key: "banner.src", label: "头图", type: "image" as const, default: "" },
      ],
    };
    expect(validateOptions({ themeColorHue: 361 }, bounded)[0]?.code).toBe("option_range");
    expect(validateOptions({ themeColorHue: -1 }, bounded)[0]?.code).toBe("option_range");
    expect(validateOptions({ stepTen: 15 }, bounded)[0]?.code).toBe("option_step");
    expect(validateOptions({ banner: { src: "//evil.example/x.png" } }, bounded)[0]?.code).toBe("option_type");
    expect(validateOptions({ banner: { src: "/uploads/x.png" } }, bounded)).toEqual([]);
    expect(normalizeLangOption({ lang: "ko", x: 1 }, { ...manifest, languages: ["zh_CN", "en"] })).toEqual({ x: 1 });
  });

  it("checks identity logo/favicon URLs and ignores prototype-pollution path segments", () => {
    const issues = validateIdentityAndMenu({ identity: { logo: "/\\evil.example/x.png" } }, manifest);
    expect(issues[0]?.code).toBe("identity_invalid");
    expect(validateIdentityAndMenu({ identity: { logo: "/uploads/a.png" } }, manifest)).toEqual([]);
    const out = writeOption({}, "__proto__.polluted", true);
    expect(out).toEqual({});
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(writeOption({}, "constructor.prototype.polluted", true)).toEqual({});
  });

  it("turns malformed manifests into invalid_manifest instead of raw TypeErrors", () => {
    for (const bad of ["null", "[]", "{}", JSON.stringify({ ...manifest, content: null })]) {
      expect(() => parseManifestText(bad)).toThrowError(CoreError);
      try {
        parseManifestText(bad);
      } catch (error) {
        expect((error as CoreError).code).toBe("invalid_manifest");
      }
    }
    expect(() => parseManifestValue(null)).toThrowError(/invalid_manifest|JSON 对象/);
    expect(parseManifestValue(manifest)).toEqual(manifest);
    expect(validateManifest(null)[0]?.code).toBe("manifest_invalid");
  });
});

function commitServer(currentOptions: string | null, captured: string[], opts?: { patchStatus?: number[] }) {
  let patchCount = 0;
  return (call: { method: string; path: string; body: unknown }) => {
    if (call.method === "GET" && call.path.startsWith("/repos/student/student.github.io/contents/src/data/site.json")) {
      if (currentOptions === null) return { status: 404, body: { message: "not found" } };
      return { body: { content: toBase64(currentOptions), type: "file" } };
    }
    if (call.path === "/repos/student/student.github.io/git/ref/heads/main") return { body: { object: { sha: "parent" } } };
    if (call.path === "/repos/student/student.github.io/git/commits/parent") return { body: { sha: "parent", tree: { sha: "base" } } };
    if (call.path === "/repos/student/student.github.io/git/blobs") {
      captured.push(atob((call.body as { content: string }).content));
      return { body: { sha: "blob" } };
    }
    if (call.path === "/repos/student/student.github.io/git/trees") {
      const tree = (call.body as { tree?: { content?: string }[] })?.tree ?? [];
      for (const entry of tree) if (typeof entry.content === "string") captured.push(entry.content);
      return { body: { sha: "tree" } };
    }
    if (call.path === "/repos/student/student.github.io/git/commits") return { body: { sha: "commit" } };
    if (call.path === "/repos/student/student.github.io/git/refs/heads/main") {
      patchCount += 1;
      const status = opts?.patchStatus?.[patchCount - 1] ?? 200;
      return status === 200 ? { body: {} } : { status, body: { message: "not fast forward" } };
    }
    return { status: 404, body: { message: "not found" } };
  };
}

describe("updateOptions (0.4.1)", () => {
  it("clears identity and menu when the student empties every field or item", async () => {
    const captured: string[] = [];
    const { gh } = makeGitHub(commitServer(JSON.stringify({ identity: { logo: "/uploads/a.png", footer: "old" }, menu: [{ label: "关于", href: "/about/" }], themeColorHue: 200 }), captured));
    await updateOptions(gh, site, {
      identity: { logo: "", favicon: "", footer: "" },
      menu: [],
      lang: "zh_CN",
    });
    const written = JSON.parse(captured[0]!) as Record<string, unknown>;
    expect(written).toEqual({ themeColorHue: 200, lang: "zh_CN" });
  });

  it("rejects out-of-range options, unsupported languages and unsafe identity URLs", async () => {
    const constrained = {
      ...site,
      manifest: {
        ...manifest,
        languages: ["zh_CN", "en"],
        options: [{ key: "themeColorHue", label: "色相", type: "number" as const, default: 250, min: 0, max: 360 }],
      },
    };
    for (const payload of [
      { themeColorHue: 400 },
      { lang: "ko" },
      { identity: { logo: "/\\evil.example/x.png" } },
      { menu: [{ label: "坏", href: "//evil.example/" }] },
    ]) {
      const captured: string[] = [];
      const { gh } = makeGitHub(commitServer(null, captured));
      await expect(updateOptions(gh, constrained, payload)).rejects.toMatchObject({ code: "invalid_input" });
      expect(captured).toHaveLength(0);
    }
  });


  it("validates every menu item even when the menu exceeds the recommended length", async () => {
    const menu = Array.from({ length: 9 }, (_, index) => ({
      label: `项 ${index}`,
      href: "javascript:alert(1)",
    }));
    const issues = validateIdentityAndMenu({ menu }, { ...manifest, routes: [{ path: "/", label: "首页" }] });
    expect(issues.some((issue) => issue.code === "menu_long" && issue.level === "warning")).toBe(true);
    expect(issues.filter((issue) => issue.code === "menu_invalid")).toHaveLength(9);
    const captured: string[] = [];
    const { gh } = makeGitHub(commitServer(null, captured));
    await expect(updateOptions(gh, site, { menu })).rejects.toMatchObject({ code: "invalid_input" });
    expect(captured).toHaveLength(0);
  });

  it("rejects malformed manifest content paths and unreadable rollback manifests cleanly", async () => {
    const weird = { ...manifest, content: { posts: 123, projects: true, profile: [] } };
    expect(() => parseManifestValue(weird)).toThrowError(CoreError);
    try {
      parseManifestValue(weird);
    } catch (error) {
      expect((error as CoreError).code).toBe("invalid_manifest");
    }
    for (const bad of [null, [], {}, "broken", { ...manifest, content: { ...manifest.content, notes: 7 } }]) {
      const { gh } = makeGitHub((call) => {
        if (call.path.includes("/git/ref/heads/")) return { body: { object: { sha: "head" } } };
        return { body: { content: toBase64(JSON.stringify(bad)), type: "file" } };
      });
      await expect(planRollback(gh, site, "old")).rejects.toMatchObject({ code: "invalid_manifest" });
    }
  });

  it("drops a stale lang unsupported by the current theme when saving other settings", async () => {
    const captured: string[] = [];
    const constrained = { ...site, manifest: { ...manifest, languages: ["zh_CN", "en"] } };
    const { gh } = makeGitHub(commitServer(JSON.stringify({ lang: "ko", themeColorHue: 250 }), captured));
    await updateOptions(gh, constrained, { "verification.google": "abc" });
    expect(JSON.parse(captured[0]!)).toEqual({ themeColorHue: 250, verification: { google: "abc" } });
  });
});

describe("applyTheme language normalization (0.4.1)", () => {
  const targetManifest = {
    id: "cactus",
    name: "Cactus",
    languages: ["zh_CN", "en"],
    build: { packageManager: "pnpm" as const, node: "24", command: "pnpm build", output: "dist" },
    content: { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" },
    postFields: ["title", "published", "description", "tags", "cover"],
  };
  const sourceSite = {
    ...site,
    manifest: { ...manifest, id: "fuwari", languages: ["zh_CN", "zh_TW", "en", "ko"] },
  };

  function themeServer(captured: string[]) {
    return (call: { method: string; path: string; body: unknown }) => {
      if (call.path.includes("/contents/src/data/profile.json")) return { body: { content: b64(JSON.stringify(blankProfile)), type: "file" } };
      if (call.path.includes("/contents/src/data/site.json")) return { body: { content: b64(JSON.stringify({ lang: "ko", themeColorHue: 300 })), type: "file" } };
      if (call.path.includes("/contents/src/content/posts")) return { body: [] };
      if (call.path.includes("/contents/src/content/projects")) return { body: [] };
      if (call.path.includes("/actions/runs")) return { body: { workflow_runs: [] } };
      if (call.path.includes("/contents/themes.json")) {
        return { body: { content: b64(JSON.stringify({ themes: [{ id: "cactus", name: "Cactus", dir: "themes/cactus" }] })), type: "file" } };
      }
      if (call.path.includes("/repos/themes/themes/git/trees/main")) {
        return { body: { tree: [
          { path: "themes/cactus/.site.json", type: "blob", sha: "m" },
          { path: "themes/cactus/src/data/site.json", type: "blob", sha: "o" },
        ] } };
      }
      if (call.path === "/repos/themes/themes/git/blobs/m") return { body: { content: b64(JSON.stringify(targetManifest)) } };
      if (call.path === "/repos/themes/themes/git/blobs/o") return { body: { content: b64(JSON.stringify({ lang: "zh_CN" })) } };
      if (call.path.startsWith("/repos/student/student.github.io/git/trees/main")) {
        return { body: { tree: [
          { path: ".site.json", type: "blob", sha: "oldm" },
          { path: "src/data/site.json", type: "blob", sha: "oldo" },
          { path: "src/content/posts/a.md", type: "blob", sha: "p" },
        ] } };
      }
      if (call.path === "/repos/student/student.github.io/git/ref/heads/main") return { body: { object: { sha: "p1" } } };
      if (call.path === "/repos/student/student.github.io/git/commits/p1") return { body: { sha: "p1", tree: { sha: "t0" } } };
      if (call.path === "/repos/student/student.github.io/git/blobs") {
        captured.push(atob((call.body as { content: string }).content));
        return { body: { sha: "blob" } };
      }
      if (call.path === "/repos/student/student.github.io/git/trees") {
        const tree = (call.body as { tree?: { content?: string }[] })?.tree ?? [];
        for (const entry of tree) if (typeof entry.content === "string") captured.push(entry.content);
        return { body: { sha: "t1" } };
      }
      if (call.path === "/repos/student/student.github.io/git/commits") return { body: { sha: "c1" } };
      if (call.path === "/repos/student/student.github.io/git/refs/heads/main") return { body: {} };
      if (call.path.startsWith("/repos/student/student.github.io/contents/.site.json")) {
        return { body: { content: b64(JSON.stringify(targetManifest)), type: "file" } };
      }
      return { status: 404, body: { message: "not found" } };
    };
  }

  it("drops a language the target theme does not support and keeps student options", async () => {
    const captured: string[] = [];
    const { gh } = makeGitHub(themeServer(captured));
    const next = await applyTheme(gh, sourceSite, { themes: { owner: "themes", repo: "themes" }, themeId: "cactus" });
    expect(next.manifest.id).toBe("cactus");
    const siteJson = captured.map((text) => { try { return JSON.parse(text) as Record<string, unknown>; } catch { return null; } }).find((value) => value && Object.prototype.hasOwnProperty.call(value, "themeColorHue"));
    expect(siteJson).toEqual({ themeColorHue: 300 });
    expect(siteJson).not.toHaveProperty("lang");
  });
});

describe("manifest parsing across read paths (0.4.1)", () => {
  it("readManifest turns null/array manifests into invalid_manifest", async () => {
    for (const body of ["null", "[]"]) {
      const { gh } = makeGitHub((call) => {
        if (call.path.endsWith("/contents/.site.json")) return { body: { content: b64(body), type: "file" } };
        return { status: 404, body: {} };
      });
      await expect(readManifest(gh, "student", "student.github.io")).rejects.toMatchObject({ code: "invalid_manifest" });
    }
  });

  it("loadSiteState throws invalid_manifest for malformed manifest shape", async () => {
    const { gh } = makeGitHub((call) => {
      if (call.path === "/graphql") {
        return {
          body: {
            data: {
              viewer: { login: "student", name: "S", avatarUrl: "" },
              repository: {
                defaultBranchRef: { name: "main", target: { oid: "h" } },
                manifest: { text: "null" },
                profile: { text: "{}" },
                options: { text: "{}" },
                postsCanonical: { entries: [] },
                postsBlog: { entries: [] },
                projects: { entries: [] },
                notes: { entries: [] },
              },
            },
          },
        };
      }
      if (call.path.includes("/actions/runs")) return { body: { workflow_runs: [] } };
      return { status: 404, body: {} };
    });
    await expect(loadSiteState(gh, "student", "student.github.io")).rejects.toMatchObject({ code: "invalid_manifest" });
  });

  it("createSite preflights the theme before creating a repo", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === "/user") return { body: { login: "student", name: "S", avatar_url: "" } };
      if (call.path.startsWith("/repos/student/student.github.io")) return { status: 404, body: {} };
      if (call.path.includes("/contents/themes.json")) {
        return { body: { content: b64(JSON.stringify({ themes: [{ id: "fuwari", name: "Fuwari", dir: "themes/fuwari" }] })), type: "file" } };
      }
      return { status: 404, body: {} };
    });
    await expect(
      createSite(gh, { skeleton: { owner: "s", repo: "t" }, themes: { owner: "themes", repo: "themes" }, themeId: "missing", repoName: "student.github.io" }),
    ).rejects.toMatchObject({ code: "template_unavailable" });
    expect(calls.some((call) => call.path.endsWith("/generate"))).toBe(false);
  });
});


describe("upload safety and concurrency (0.4.1)", () => {
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZBZsAAAAASUVORK5CYII=";

  it("rejects SVG uploads and MIME/magic mismatches before touching GitHub", async () => {
    const { gh, calls } = makeGitHub(() => ({ status: 500, body: {} }));
    await expect(uploadImage(gh, site, { name: "icon.svg", base64: png })).rejects.toMatchObject({ code: "invalid_input" });
    await expect(uploadImage(gh, site, { name: "photo.png", base64: toBase64("not a png") })).rejects.toMatchObject({ code: "invalid_input" });
    expect(calls).toHaveLength(0);
  });

  it("retries a concurrent upload with a fresh parent and unique filename", async () => {
    const blobBodies: string[] = [];
    let refReads = 0;
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === "/repos/student/student.github.io/git/ref/heads/main") {
        refReads += 1;
        return { body: { object: { sha: refReads === 1 ? "parent1" : "parent2" } } };
      }
      if (call.path.startsWith("/repos/student/student.github.io/contents/public/uploads")) {
        if (call.path.includes("ref=parent1")) return { status: 404, body: {} };
        return { body: [{ name: "文章-2026-12-15.png" }] };
      }
      if (call.path === "/repos/student/student.github.io/git/commits/parent2") {
        return { body: { sha: "parent2", tree: { sha: "base2" } } };
      }
      if (call.path === "/repos/student/student.github.io/git/blobs") {
        blobBodies.push((call.body as { content: string }).content);
        return { body: { sha: "blob" } };
      }
      if (call.path === "/repos/student/student.github.io/git/trees") return { body: { sha: "tree" } };
      if (call.path === "/repos/student/student.github.io/git/commits") return { body: { sha: "commit" } };
      if (call.path === "/repos/student/student.github.io/git/refs/heads/main") return { body: {} };
      return { status: 404, body: { message: "not found" } };
    });
    const committed: { commitSha: string; previousSha: string }[] = [];
    const path = await uploadImage(gh, site, {
      name: "截图.png",
      base64: png,
      title: "文章",
      date: "2026-12-15",
      onCommitted: (info) => committed.push(info),
    });
    expect(path).toBe("/uploads/文章-2026-12-15-2.png");
    expect(committed).toEqual([{ commitSha: "commit", previousSha: "parent2" }]);
    expect(blobBodies).toHaveLength(1);
    const tree = calls.find((call) => call.path === "/repos/student/student.github.io/git/trees");
    expect((tree?.body as { tree: { path: string }[] }).tree[0]?.path).toBe("public/uploads/文章-2026-12-15-2.png");
  });

  it("accepts AVIF files whose compatible brands include avif even when major brand is mif1", async () => {
    const binary = "\x00\x00\x00\x18ftypmif1\x00\x00\x00\x00avifmif1";
    const payload = b64(binary);
    const { gh } = makeGitHub((call) => {
      if (call.path === "/repos/student/student.github.io/git/ref/heads/main") return { body: { object: { sha: "parent" } } };
      if (call.path.startsWith("/repos/student/student.github.io/contents/public/uploads")) return { status: 404, body: {} };
      if (call.path === "/repos/student/student.github.io/git/commits/parent") return { body: { sha: "parent", tree: { sha: "base" } } };
      if (call.path === "/repos/student/student.github.io/git/blobs") return { body: { sha: "blob" } };
      if (call.path === "/repos/student/student.github.io/git/trees") return { body: { sha: "tree" } };
      if (call.path === "/repos/student/student.github.io/git/commits") return { body: { sha: "commit" } };
      if (call.path === "/repos/student/student.github.io/git/refs/heads/main") return { body: {} };
      return { status: 404, body: { message: "not found" } };
    });
    const path = await uploadImage(gh, site, { name: "photo.avif", base64: payload, title: "文章", date: "2026-12-15" });
    expect(path).toMatch(/^\/uploads\/.*\.avif$/);
  });
});

describe("rollback language normalization (0.4.1)", () => {
  it("rewrites restored site.json without a language the current theme lacks", async () => {
    const currentManifest = { ...manifest, id: "fuwari", languages: ["zh_CN", "en"] };
    const currentSite = { ...site, manifest: currentManifest };
    const targetManifest = { ...manifest, id: "fuwari", languages: ["zh_CN", "en"] };
    const written: string[] = [];
    const { gh } = makeGitHub((call) => {
      if (call.path.startsWith("/repos/student/student.github.io/contents/.site.json")) {
        return { body: { content: toBase64(JSON.stringify(targetManifest)), type: "file" } };
      }
      if (call.path === "/repos/student/student.github.io/git/ref/heads/main") return { body: { object: { sha: "head" } } };
      if (call.path.startsWith("/repos/student/student.github.io/git/trees/head")) {
        return { body: { tree: [{ path: "src/data/site.json", sha: "new", type: "blob" }] } };
      }
      if (call.path.startsWith("/repos/student/student.github.io/git/trees/old")) {
        return { body: { tree: [{ path: "src/data/site.json", sha: "old", type: "blob" }] } };
      }
      if (call.path === "/repos/student/student.github.io/git/blobs/old") {
        return { body: { content: toBase64(JSON.stringify({ lang: "ko", themeColorHue: 300 })) } };
      }
      if (call.path === "/repos/student/student.github.io/git/commits/head") return { body: { sha: "head", tree: { sha: "base" } } };
      if (call.path === "/repos/student/student.github.io/git/blobs") {
        written.push(atob((call.body as { content: string }).content));
        return { body: { sha: "blob" } };
      }
      if (call.path === "/repos/student/student.github.io/git/trees") {
        const tree = (call.body as { tree?: { content?: string }[] })?.tree ?? [];
        for (const entry of tree) if (typeof entry.content === "string") written.push(entry.content);
        return { body: { sha: "tree" } };
      }
      if (call.path === "/repos/student/student.github.io/git/commits") return { body: { sha: "commit" } };
      if (call.path === "/repos/student/student.github.io/git/refs/heads/main") return { body: {} };
      return { status: 404, body: { message: "not found" } };
    });
    const result = await rollbackTo(gh, currentSite, "old");
    expect(result.commitSha).toBe("commit");
    expect(JSON.parse(written[0]!)).toEqual({ themeColorHue: 300 });
  });
});

it("GitHub client refuses cross-origin and non-API absolute URLs without sending the token", async () => {
  const { gh, calls } = makeGitHub(() => ({ body: { ok: true } }));
  await expect(gh.request("GET", "https://evil.example/steal")).rejects.toMatchObject({ code: "invalid_input" });
  await expect(gh.request("GET", "//evil.example/steal")).rejects.toMatchObject({ code: "invalid_input" });
  await expect(gh.request("GET", "repos/foo/bar")).rejects.toMatchObject({ code: "invalid_input" });
  expect(calls.length).toBe(0);
  await gh.request("GET", "/user");
  expect(calls[0]?.path).toBe("/user");
});
