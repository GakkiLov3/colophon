import { describe, expect, it } from "vitest";
import { CoreError } from "../src/errors";
import { toBase64 } from "../src/github";
import { getThemeCapabilityCatalog, getThemeManifest } from "../src/themes";
import { makeGitHub, manifest } from "./helpers";

const b64 = toBase64;

describe("getThemeManifest", () => {
  it("reads a theme manifest by encoded theme directory", async () => {
    const templateManifest = {
      ...manifest,
      id: "template",
      name: "Colophon Template",
      languages: ["zh_CN", "en"],
      options: [
        { key: "postsPerPage", label: "每页文章", type: "number", default: 10, min: 1, max: 50, requires: "pagination" },
        { key: "features.rss", label: "RSS", type: "boolean", default: true },
      ],
      capabilities: { catalog: 1, provides: ["notes", "pagination", "rss"] },
      routes: [{ path: "/", label: "首页" }],
      content: { ...manifest.content, notes: "src/content/notes" },
    };
    const { gh, calls } = makeGitHub((call) => {
      if (call.path === "/repos/themes/repo/contents/themes/template/.site.json?ref=main") {
        return { body: { content: b64(JSON.stringify(templateManifest)), type: "file" } };
      }
      return { status: 404, body: { message: "not found" } };
    });
    const parsed = await getThemeManifest(gh, "themes", "repo", "themes/template");
    expect(parsed).toMatchObject({
      id: "template",
      name: "Colophon Template",
      languages: ["zh_CN", "en"],
      routes: [{ path: "/", label: "首页" }],
      capabilities: { catalog: 1, provides: ["notes", "pagination", "rss"] },
    });
    expect(parsed.options?.[0]).toMatchObject({ key: "postsPerPage", type: "number", default: 10 });
    expect(calls).toHaveLength(1);
  });

  it("converts missing, malformed and structurally invalid manifests into CoreError", async () => {
    const missing = makeGitHub(() => ({ status: 404, body: { message: "not found" } }));
    await expect(getThemeManifest(missing.gh, "themes", "repo", "themes/missing")).rejects.toMatchObject({
      code: "invalid_manifest",
    });

    const badBase64 = makeGitHub(() => ({ body: { content: "!!!notbase64!!!" } }));
    await expect(getThemeManifest(badBase64.gh, "themes", "repo", "themes/fuwari")).rejects.toMatchObject({
      code: "invalid_manifest",
    });

    const badJson = makeGitHub(() => ({ body: { content: b64("not json") } }));
    await expect(getThemeManifest(badJson.gh, "themes", "repo", "themes/fuwari")).rejects.toMatchObject({
      code: "invalid_manifest",
    });

    const badOptions = makeGitHub(() => ({
      body: { content: b64(JSON.stringify({ ...manifest, options: [null] })) },
    }));
    await expect(getThemeManifest(badOptions.gh, "themes", "repo", "themes/fuwari")).rejects.toMatchObject({
      code: "invalid_manifest",
    });

    const unwrapped = await getThemeManifest(badBase64.gh, "themes", "repo", "themes/fuwari").catch((error: unknown) => error);
    expect(unwrapped).toBeInstanceOf(CoreError);
  });

  it("rejects non-string and unsafe theme directories before calling GitHub", async () => {
    const { gh, calls } = makeGitHub(() => {
      throw new Error("should not call GitHub");
    });
    for (const dir of [123, null, undefined, {}, [], "", "/", ".", "..", "themes/../other", "themes//fuwari", "themes\\fuwari"]) {
      await expect(getThemeManifest(gh, "themes", "repo", dir as never)).rejects.toMatchObject({
        code: "template_unavailable",
      });
    }
    expect(calls).toHaveLength(0);
  });
});

describe("getThemeCapabilityCatalog", () => {
  const catalog = (capabilities: unknown) => makeGitHub((call) => {
    if (call.path === "/repos/themes/repo/contents/capabilities.json?ref=main") {
      return { body: { content: b64(JSON.stringify({ version: 1, capabilities })) } };
    }
    return { status: 404, body: { message: "not found" } };
  });

  it("reads bilingual floor and extra capabilities", async () => {
    const { gh } = catalog([
      { key: "notes", label: "小笺", labelEn: "Notes", description: "热力图", descriptionEn: "Heatmap", tier: "floor" },
      { key: "toc", label: "目录", labelEn: "Contents", description: "文章目录", descriptionEn: "Post TOC", tier: "extra" },
    ]);
    await expect(getThemeCapabilityCatalog(gh, "themes", "repo")).resolves.toEqual([
      { key: "notes", label: "小笺", labelEn: "Notes", description: "热力图", descriptionEn: "Heatmap", tier: "floor" },
      { key: "toc", label: "目录", labelEn: "Contents", description: "文章目录", descriptionEn: "Post TOC", tier: "extra" },
    ]);
  });

  it("rejects malformed or incomplete catalogs with invalid_manifest", async () => {
    const cases: unknown[] = [
      [],
      "bad",
      [{ key: "notes", label: "小笺", labelEn: "Notes", description: "热力图", descriptionEn: "Heatmap", tier: "flor" }],
      [{ key: "notes", label: "小笺", labelEn: "", description: "热力图", descriptionEn: "Heatmap", tier: "floor" }],
      [{ key: "notes", label: "小笺", labelEn: "Notes", description: "热力图", descriptionEn: "Heatmap", tier: "floor" }, { key: "notes", label: "重复", labelEn: "Dup", description: "重复", descriptionEn: "Dup", tier: "floor" }],
      [{ key: "toc", label: "目录", labelEn: "TOC", description: "目录", descriptionEn: "TOC", tier: "extra" }],
      [null],
    ];
    for (const value of cases) {
      const { gh } = catalog(value);
      await expect(getThemeCapabilityCatalog(gh, "themes", "repo")).rejects.toMatchObject({ code: "invalid_manifest" });
    }
  });
});
