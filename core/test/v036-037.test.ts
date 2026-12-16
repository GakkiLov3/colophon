import { describe, expect, it } from "vitest";
import {
  effectiveOptions,
  findImagesMissingAlt,
  formatProjectPeriod,
  isWechatSocialName,
  parseProject,
  prePublishWarnings,
  serializeProject,
  uploadFileName,
  uploadImage,
  uploadTitleSlug,
  validateOptions,
  validateProfile,
  validateProject,
  type Post,
  type Project,
  type SiteManifest,
  type SiteState,
} from "../src/index";
import { makeGitHub, manifest, site } from "./helpers";

const emptyPost = (overrides: Partial<Post> = {}): Post => ({
  slug: "hello",
  title: "Hello",
  published: "2026-01-01",
  description: "A short summary",
  tags: [],
  cover: "",
  body: "Body",
  ...overrides,
});

const baseState = (overrides: Partial<SiteState> = {}): SiteState => ({
  site,
  profile: { name: "Student", tagline: "", avatar: "", bio: "", email: "", social: [] },
  posts: [emptyPost()],
  projects: [],
  notes: [],
  options: {},
  lastRun: null,
  ...overrides,
});

describe("image options (0.3.6)", () => {
  const imageManifest: SiteManifest = {
    ...manifest,
    options: [
      { key: "banner.src", label: "头图", type: "image", default: "" },
      { key: "banner.position", label: "位置", type: "select", default: "center", choices: [{ value: "center", label: "居中" }] },
    ],
  };

  it("treats image values as strings and falls back to the default", () => {
    expect(effectiveOptions(imageManifest, { banner: { src: "/uploads/a.png" } })).toEqual({
      "banner.src": "/uploads/a.png",
      "banner.position": "center",
    });
    expect(effectiveOptions(imageManifest, {})).toEqual({ "banner.src": "", "banner.position": "center" });
  });

  it("validates image option types", () => {
    expect(validateOptions({ banner: { src: 12 } }, imageManifest)).toEqual([
      expect.objectContaining({ level: "error", path: "site.json#banner.src", code: "option_type" }),
    ]);
    expect(validateOptions({ banner: { src: "/uploads/a.png" } }, imageManifest)).toEqual([]);
  });
});

describe("project date range (0.3.7)", () => {
  const project: Project = {
    slug: "demo",
    title: "Demo",
    cover: "",
    link: "",
    description: "",
    order: 1,
    start: "2024-09",
    end: "present",
    body: "Details",
  };

  it("round-trips start, end and present", () => {
    const text = serializeProject(project);
    expect(text).toContain('start: "2024-09"');
    expect(text).toContain("end: present");
    expect(parseProject("demo", text)).toEqual(project);
  });

  it("round-trips a concrete end month", () => {
    const finished = { ...project, end: "2025-06" };
    expect(parseProject("demo", serializeProject(finished))).toEqual(finished);
  });

  it("keeps legacy projects without dates clean and does not serialize empty fields", () => {
    const legacy: Project = { slug: "old", title: "Old", cover: "", link: "", description: "", order: 2, body: "" };
    const text = serializeProject(legacy);
    expect(text).not.toContain("start:");
    expect(text).not.toContain("end:");
    expect(parseProject("old", text)).toEqual(legacy);
  });

  it("formats periods in Chinese and English", () => {
    expect(formatProjectPeriod("2024-09", "present", "zh_CN")).toBe("2024.09 — 至今");
    expect(formatProjectPeriod("2024-09", "2025-06", "zh_CN")).toBe("2024.09 — 2025.06");
    expect(formatProjectPeriod("2024-09", "present", "en")).toBe("Sep 2024 — Present");
    expect(formatProjectPeriod("2024-09", "2025-06", "en")).toBe("Sep 2024 — Jun 2025");
    expect(formatProjectPeriod(undefined, undefined, "en")).toBe("");
  });

  it("validates month formats and order", () => {
    const codes = (p: Project) => validateProject(p).map((issue) => `${issue.level}:${issue.code}`);
    expect(codes({ ...project, start: "2024-9" })).toContain("error:project_date_invalid");
    expect(codes({ ...project, end: "June" })).toContain("error:project_date_invalid");
    expect(codes({ ...project, start: "2025-06", end: "2024-09" })).toContain("warning:project_dates_order");
    expect(validateProject(project)).toEqual([]);
  });
});

describe("WeChat social validation (0.3.7)", () => {
  it("recognises WeChat by name", () => {
    expect(isWechatSocialName("微信")).toBe(true);
    expect(isWechatSocialName("WeChat")).toBe(true);
    expect(isWechatSocialName("weixin")).toBe(true);
    expect(isWechatSocialName("GitHub")).toBe(false);
  });

  it("does not require http(s) for WeChat but still requires it for other links", () => {
    const base = { name: "A", tagline: "", avatar: "", bio: "", email: "", social: [] };
    expect(validateProfile({ ...base, social: [{ name: "微信", url: "colophon_wechat" }] })).toEqual([]);
    expect(
      validateProfile({
        ...base,
        social: [
          { name: "GitHub", url: "github.com/a" },
          { name: "WeChat", url: "my-id" },
        ],
      }).map((issue) => issue.code),
    ).toEqual(["social_url"]);
  });
});

describe("readable upload filenames (0.3.7)", () => {
  it("keeps Chinese and turns spaces/punctuation into hyphens", () => {
    expect(uploadTitleSlug("我的 第一篇 / 文章")).toBe("我的-第一篇-文章");
    expect(uploadTitleSlug("  ")).toBe("image");
    expect(uploadTitleSlug("A".repeat(80)).length).toBe(40);
  });

  it("strips URL and Markdown sensitive characters from titles", () => {
    expect(uploadTitleSlug("项目 #1 (draft [final] 50% & 'q' {x}")).toBe("项目-1-draft-final-50-q-x");
    expect(uploadTitleSlug("a#b(c)[d]%e&f'g{h}")).toBe("a-b-c-d-e-f-g-h");
    const slug = uploadTitleSlug("项目 #1 (draft [final] 50% & 'q' {x})");
    expect(slug).not.toMatch(/[#()[\]%&'{}]/);
    expect(uploadTitleSlug("my_file.v2")).toBe("my_file.v2");
  });

  it("builds title-date names and deduplicates", () => {
    expect(uploadFileName({ title: "我的 照片", name: "IMG 1.PNG", date: "2026-12-15" })).toBe("我的-照片-2026-12-15.png");
    expect(
      uploadFileName({
        title: "我的 照片",
        name: "IMG 1.png",
        date: "2026-12-15",
        existing: ["我的-照片-2026-12-15.png", "我的-照片-2026-12-15-2.png"],
      }),
    ).toBe("我的-照片-2026-12-15-3.png");
    expect(uploadFileName({ name: "中文 空格.jpg", date: "2026-12-15" })).toBe("中文-空格-2026-12-15.jpg");
  });

  it("uploads under the readable path and checks existing files", async () => {
    const { gh, calls } = makeGitHub((call) => {
      if (call.method === "GET" && call.path.startsWith("/repos/student/student.github.io/contents/public/uploads")) {
        return { body: [{ name: "文章-2026-12-15.png" }] };
      }
      if (call.path === "/repos/student/student.github.io/git/ref/heads/main") return { body: { object: { sha: "parent" } } };
      if (call.path === "/repos/student/student.github.io/git/commits/parent") return { body: { sha: "parent", tree: { sha: "base-tree" } } };
      if (call.path === "/repos/student/student.github.io/git/blobs") return { body: { sha: "blob" } };
      if (call.path === "/repos/student/student.github.io/git/trees") return { body: { sha: "new-tree" } };
      if (call.path === "/repos/student/student.github.io/git/commits") return { body: { sha: "new-commit" } };
      if (call.path === "/repos/student/student.github.io/git/refs/heads/main") return { body: {} };
      return { status: 404, body: { message: "not found" } };
    });
    const committed: { commitSha: string; previousSha: string }[] = [];
    const path = await uploadImage(gh, site, {
      name: "截图.png",
      base64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZBZsAAAAASUVORK5CYII=",
      title: "文章",
      date: "2026-12-15",
      onCommitted: (info) => committed.push(info),
    });
    expect(path).toBe("/uploads/文章-2026-12-15-2.png");
    expect(committed).toEqual([{ commitSha: "new-commit", previousSha: "parent" }]);
    const tree = calls.find((call) => call.path === "/repos/student/student.github.io/git/trees");
    expect((tree?.body as { tree: { path: string }[] }).tree[0]?.path).toBe("public/uploads/文章-2026-12-15-2.png");
  });
});

describe("pre-publish self check (0.3.7)", () => {
  it("finds Markdown and HTML images with empty alt", () => {
    expect(findImagesMissingAlt("![a](/x.png) ![](/y.png) ![ ](/z.png) <img src=\"/h.png\"> <img alt=\"ok\" src=\"/i.png\">")).toEqual([
      "/y.png",
      "/z.png",
      '<img src="/h.png">',
    ]);
  });

  it("ignores images inside fenced code blocks and inline code spans", () => {
    const body = [
      "```md",
      "![](/uploads/code-fence.png)",
      '<img src="/uploads/code-fence-html.png">',
      "```",
      "~~~",
      "![](/uploads/tilde-fence.png)",
      "~~~",
      "Inline `![](/uploads/inline-code.png)` and ``<img src=\"/uploads/inline-html.png\">`` but ![](/uploads/real.png).",
    ].join("\n");
    expect(findImagesMissingAlt(body)).toEqual(["/uploads/real.png"]);
  });

  it("supports angle-bracket destinations and unquoted HTML alt", () => {
    expect(findImagesMissingAlt("![](</my file.png>) ![ok](</my file.png>)")).toEqual(["/my file.png"]);
    expect(
      findImagesMissingAlt('<img alt=logo src="/a.png"> <img alt="" src="/b.png"> <img src="/d.png">'),
    ).toEqual(['<img alt="" src="/b.png">', '<img src="/d.png">']);
  });

  it("returns non-blocking warnings for title, description, alt and share image", () => {
    const warnings = prePublishWarnings(
      baseState({
        posts: [
          emptyPost({ slug: "bad", title: " ", description: "x".repeat(201), body: "![](/uploads/pic.png)" }),
        ],
      }),
    );
    expect(warnings.map((w) => w.code)).toEqual(["title", "description", "image_alt", "share_image"]);
    expect(warnings[1]).toMatchObject({ target: "posts/bad", field: "desc", detail: "201" });
    expect(warnings[2]).toMatchObject({ target: "posts/bad", field: "body", count: 1, detail: "/uploads/pic.png" });
    expect(warnings[3]).toMatchObject({ target: "posts/bad", field: "cover" });
  });

  it("includes projects in pre-publish warnings", () => {
    const project: Project = {
      slug: "proj",
      title: " ",
      cover: "",
      link: "",
      description: "y".repeat(201),
      order: 1,
      body: "![](/uploads/proj.png)",
    };
    const warnings = prePublishWarnings(
      baseState({ posts: [], projects: [project], options: { shareImage: "" } }),
    );
    expect(warnings.map((w) => w.code)).toEqual(["title", "description", "image_alt", "share_image"]);
    expect(warnings[0]).toMatchObject({ target: "projects/proj", field: "title" });
    expect(warnings[1]).toMatchObject({ target: "projects/proj", field: "desc", detail: "201" });
    expect(warnings[2]).toMatchObject({ target: "projects/proj", field: "body", count: 1, detail: "/uploads/proj.png" });
    expect(warnings[3]).toMatchObject({ target: "projects/proj", field: "cover" });
  });

  it("treats a site share image or content cover as satisfying the share check", () => {
    const withShare = prePublishWarnings(baseState({ options: { shareImage: "/uploads/share.png" } }));
    expect(withShare).toEqual([]);
    const withCover = prePublishWarnings(baseState({ posts: [emptyPost({ cover: "/uploads/cover.png" })] }));
    expect(withCover).toEqual([]);
    const cleanProject: Project = {
      slug: "clean",
      title: "Clean",
      cover: "/uploads/project-cover.png",
      link: "",
      description: "",
      order: 1,
      body: "",
    };
    expect(
      prePublishWarnings(baseState({ posts: [], projects: [cleanProject], options: {} })),
    ).toEqual([]);
    expect(prePublishWarnings(baseState({ posts: [], projects: [], options: {} }))).toEqual([
      { code: "share_image", target: "site", field: "site-share-image" },
    ]);
  });
});
