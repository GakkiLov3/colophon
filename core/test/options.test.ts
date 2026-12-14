import { describe, expect, it } from "vitest";
import {
  effectiveOptions,
  optionSupported,
  optionValue,
  pruneMenu,
  readOption,
  validateIdentityAndMenu,
  validateOptions,
  writeOption,
  type SiteOption,
  type SiteManifest,
} from "../src/index";

const manifest: SiteManifest = {
  name: "Fuwari",
  build: { packageManager: "pnpm", node: "22", command: "pnpm build", output: "dist" },
  content: { posts: "src/content/posts", projects: "src/content/projects", profile: "src/data/profile.json" },
  postFields: ["title"],
  routes: [
    { path: "/", label: "首页" },
    { path: "/archive/", label: "归档" },
  ],
  options: [
    { key: "themeColorHue", label: "主题色", type: "number", default: 250, min: 0, max: 360 },
    { key: "postsPerPage", label: "每页文章数", type: "number", default: 10, min: 1, max: 50 },
    { key: "features.rss", label: "RSS", type: "boolean", default: true },
    { key: "footer", label: "页脚", type: "string", default: "" },
    {
      key: "density",
      label: "密度",
      type: "select",
      default: "normal",
      choices: [
        { value: "normal", label: "常规" },
        { value: "compact", label: "紧凑" },
      ],
    },
  ],
};

describe("site options", () => {
  it("reads and writes dotted keys without touching siblings", () => {
    const start = { features: { rss: true, katex: true } };
    const next = writeOption(start, "features.rss", false);
    expect(next).toEqual({ features: { rss: false, katex: true } });
    expect(start.features.rss).toBe(true); // 不改原对象
    expect(readOption(next, "features.rss")).toBe(false);
    expect(readOption(next, "features.missing")).toBeUndefined();
  });

  it("builds missing branches on write", () => {
    expect(writeOption({}, "features.rss", true)).toEqual({ features: { rss: true } });
  });

  it("falls back to the theme default", () => {
    const posts: SiteOption = manifest.options!.find((option) => option.key === "postsPerPage")!;
    expect(optionValue(posts, {})).toBe(10);
    expect(optionValue(posts, { postsPerPage: 7 })).toBe(7);
  });

  it("ignores a stored select value the theme does not offer", () => {
    const density = manifest.options!.find((option) => option.key === "density")!;
    expect(optionValue(density, { density: "compact" })).toBe("compact");
    expect(optionValue(density, { density: "spacious" })).toBe("normal");
  });

  it("treats non-boolean stored values as the default", () => {
    const rss = manifest.options!.find((option) => option.key === "features.rss")!;
    expect(optionValue(rss, { features: { rss: "yes" } })).toBe(true);
    expect(optionValue(rss, { features: { rss: false } })).toBe(false);
  });

  it("reports values of the wrong type", () => {
    const issues = validateOptions({ postsPerPage: "ten", features: { rss: "on" } }, manifest);
    expect(issues.map((issue) => issue.path)).toEqual(["site.json#postsPerPage", "site.json#features.rss"]);
  });

  it("accepts valid values", () => {
    expect(validateOptions({ postsPerPage: 12, features: { rss: false }, density: "compact" }, manifest)).toEqual([]);
  });

  it("keeps menu targets inside the theme's own pages", () => {
    const issues = validateIdentityAndMenu({ menu: [{ label: "作品", href: "/projects/" }] }, manifest);
    expect(issues).toHaveLength(1);
    expect(issues[0]!.code).toBe("menu_target");
  });

  it("accepts a menu that points at real routes", () => {
    expect(
      validateIdentityAndMenu({ menu: [{ label: "归档", href: "/archive/" }] }, manifest),
    ).toEqual([]);
  });

  it("rejects a menu item with no name or target", () => {
    expect(validateIdentityAndMenu({ menu: [{ label: "", href: "/" }] }, manifest)[0]!.code).toBe("menu_invalid");
    expect(validateIdentityAndMenu({ menu: [{ label: "首页" }] }, manifest)[0]!.code).toBe("menu_invalid");
  });

  it("warns when the menu gets long", () => {
    const menu = Array.from({ length: 9 }, () => ({ label: "首页", href: "/" }));
    expect(validateIdentityAndMenu({ menu }, manifest)[0]!.code).toBe("menu_long");
  });

  it("shape-checks identity", () => {
    expect(validateIdentityAndMenu({ identity: { logo: 42 } }, manifest)[0]!.code).toBe("identity_invalid");
    expect(validateIdentityAndMenu({ identity: "nope" }, manifest)[0]!.code).toBe("identity_invalid");
    expect(validateIdentityAndMenu({ identity: { logo: "/uploads/a.png", footer: "© 2026" } }, manifest)).toEqual([]);
  });
});

describe("theme capability catalog", () => {
  const capped: SiteManifest = {
    ...manifest,
    capabilities: { catalog: 1, provides: ["pagination", "themeColor"] },
    options: [
      { key: "themeColorHue", label: "主题色", type: "number", default: 250, requires: "themeColor" },
      { key: "postsPerPage", label: "每页", type: "number", default: 8, requires: "pagination" },
      { key: "features.katex", label: "公式", type: "boolean", default: true, requires: "katex" },
      { key: "features.rss", label: "RSS", type: "boolean", default: true },
    ],
  };

  it("supports options whose required capability is declared", () => {
    expect(optionSupported(capped, capped.options![0]!)).toBe(true);
    expect(optionSupported(capped, capped.options![1]!)).toBe(true);
    expect(optionSupported(capped, capped.options![3]!)).toBe(true);
  });

  it("hides options whose required capability is missing", () => {
    expect(optionSupported(capped, capped.options![2]!)).toBe(false);
  });

  it("effectiveOptions omits unsupported options instead of greying them", () => {
    const effective = effectiveOptions(capped, { themeColorHue: 120, postsPerPage: 5, features: { katex: false, rss: false } });
    expect(effective).toEqual({ themeColorHue: 120, postsPerPage: 5, "features.rss": false });
    expect("features.katex" in effective).toBe(false);
  });

  it("validateOptions ignores stored values for unsupported options", () => {
    expect(validateOptions({ features: { katex: "bad" } }, capped)).toEqual([]);
  });

  it("treats a legacy manifest without capabilities as supporting unconstrained options", () => {
    expect(optionSupported(manifest, manifest.options![0]!)).toBe(true);
  });
});

describe("pruneMenu", () => {
  const routes = [{ path: "/" }, { path: "/about/" }, { path: "/posts/" }];

  it("keeps links the new theme can serve", () => {
    expect(pruneMenu([{ label: "关于", href: "/about/" }], routes)).toEqual([{ label: "关于", href: "/about/" }]);
  });

  it("drops links the new theme cannot serve", () => {
    expect(pruneMenu([{ label: "关于", href: "/about/" }, { label: "归档", href: "/archive/" }], routes)).toEqual([
      { label: "关于", href: "/about/" },
    ]);
  });

  it("returns nothing when every link is gone", () => {
    expect(pruneMenu([{ label: "归档", href: "/archive/" }], routes)).toEqual([]);
  });

  it("leaves the menu alone when the theme declares no routes", () => {
    const menu = [{ label: "随便", href: "/whatever/" }];
    expect(pruneMenu(menu, [])).toEqual(menu);
  });

  it("normalizes trailing slashes and migrates legacy /blog and /work menu links", () => {
    const targetRoutes = [{ path: "/" }, { path: "/posts/" }, { path: "/projects/" }, { path: "/about/" }];
    expect(
      pruneMenu(
        [
          { label: "首页", href: "/" },
          { label: "文章", href: "/blog" },
          { label: "作品", href: "/projects" },
          { label: "旧作品", href: "/work" },
          { label: "关于", href: "/about" },
        ],
        targetRoutes,
      ),
    ).toEqual([
      { label: "首页", href: "/" },
      { label: "文章", href: "/posts/" },
      { label: "作品", href: "/projects/" },
      { label: "关于", href: "/about/" },
    ]);
  });

  it("drops blank or whitespace-only href entries even when / is allowed", () => {
    const targetRoutes = [{ path: "/" }, { path: "/posts/" }];
    expect(
      pruneMenu(
        [
          { label: "空链接", href: "" },
          { label: "空白链接", href: "   " },
          { label: "文章", href: "/posts/" },
        ],
        targetRoutes,
      ),
    ).toEqual([{ label: "文章", href: "/posts/" }]);
  });
});
