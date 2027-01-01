import { isContentLangCode, isValidSlug, normalizeDate } from "./content";
import { CoreError } from "./errors";
import type { Issue, Note, Profile, Project, Post, SiteManifest } from "./types";
import { isSafeAssetUrl, isSafeLinkUrl } from "./url";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const YEAR_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** 微信按名称识别：它与普通超链不同，url 字段存的是微信号纯文本。 */
export function isWechatSocialName(name: string): boolean {
  return /微信|wechat|weixin/i.test(name);
}

export function validatePost(post: Post): Issue[] {
  const issues: Issue[] = [];
  const at = (field: string) => `posts/${post.slug || "(未命名)"}.md#${field}`;

  if (!isValidSlug(post.slug)) {
    issues.push({
      level: "error",
      path: at("slug"),
      code: "slug_invalid",
      message: "文章的链接名只能用英文小写、数字和连字符。",
      hint: "例如 hello-world；中文标题也可以，链接名另取一个。",
    });
  }
  if (!post.title.trim()) {
    issues.push({ level: "error", path: at("title"), code: "title_required", message: "标题不能为空。" });
  } else if (post.title.length > 120) {
    issues.push({ level: "warning", path: at("title"), code: "title_long", message: "标题超过 120 个字，列表里会被截断。" });
  }
  if (!DATE.test(post.published) || normalizeDate(post.published) !== post.published) {
    issues.push({
      level: "error",
      path: at("published"),
      code: "date_invalid",
      message: "发布日期必须是 YYYY-MM-DD。",
      hint: "例如 2026-12-11。",
    });
  }
  if (!post.body.trim()) {
    issues.push({
      level: "error",
      path: at("body"),
      code: "post_empty",
      message: "文章正文不能为空。",
      hint: "写一段正文再保存。",
    });
  }
  if (post.description.length > 200) {
    issues.push({ level: "warning", path: at("description"), code: "description_long", message: "摘要超过 200 字，卡片上放不下。" });
  }
  if (post.tags.length > 10) {
    issues.push({ level: "warning", path: at("tags"), code: "tags_many", message: "标签超过 10 个，建议精简。" });
  }
  for (const tag of post.tags) {
    if (tag.trim() === "" || tag.length > 30) {
      issues.push({ level: "warning", path: at("tags"), code: "tag_invalid", message: `标签「${tag}」为空或太长。` });
    }
  }
  issues.push(...checkImage(post.cover, at("cover"), "封面"));
  if (post.lang && !isContentLangCode(post.lang)) {
    issues.push({
      level: "error",
      path: at("lang"),
      code: "lang_invalid",
      message: "主语言不是支持的语言代码。",
      hint: "例如 zh_CN、en、ko。",
    });
  }
  for (const [locale, translation] of Object.entries(post.translations ?? {})) {
    const tat = (field: string) => `posts/${post.slug || "(未命名)"}.${locale}.md#${field}`;
    if (!isContentLangCode(locale)) {
      issues.push({ level: "error", path: tat("lang"), code: "lang_invalid", message: "译文语言不是支持的语言代码。" });
    }
    if (post.lang && locale === post.lang) {
      issues.push({ level: "error", path: tat("lang"), code: "lang_duplicate", message: "译文语言不能与主语言相同。" });
    }
    if (!translation.title.trim()) {
      issues.push({ level: "error", path: tat("title"), code: "title_required", message: "译文标题不能为空。" });
    } else if (translation.title.length > 120) {
      issues.push({ level: "warning", path: tat("title"), code: "title_long", message: "译文标题超过 120 个字，列表里会被截断。" });
    }
    if (!translation.body.trim()) {
      issues.push({
        level: "error",
        path: tat("body"),
        code: "post_empty",
        message: "译文正文不能为空。",
        hint: "写一段译文正文再保存。",
      });
    }
    if (translation.description.length > 200) {
      issues.push({ level: "warning", path: tat("description"), code: "description_long", message: "译文摘要超过 200 字，卡片上放不下。" });
    }
  }
  return issues;
}

export function validateNote(note: Note): Issue[] {
  const issues: Issue[] = [];
  const at = (field: string) => `notes/${note.slug || "(未命名)"}.md#${field}`;

  if (!isValidSlug(note.slug)) {
    issues.push({
      level: "error",
      path: at("slug"),
      code: "note_slug_invalid",
      message: "小笺的文件名只能用英文小写、数字和连字符。",
    });
  }
  if (!DATE.test(note.date) || normalizeDate(note.date) !== note.date) {
    issues.push({
      level: "error",
      path: at("date"),
      code: "note_date_invalid",
      message: "小笺日期必须是 YYYY-MM-DD。",
      hint: "例如 2026-12-16。",
    });
  }
  if (!note.body.trim()) {
    issues.push({
      level: "error",
      path: at("body"),
      code: "note_empty",
      message: "小笺正文不能为空。",
      hint: "写一句今天发生的事再保存。",
    });
  }
  return issues;
}

export function validateProject(project: Project): Issue[] {
  const issues: Issue[] = [];
  const at = (field: string) => `projects/${project.slug || "(未命名)"}.md#${field}`;

  if (!isValidSlug(project.slug)) {
    issues.push({
      level: "error",
      path: at("slug"),
      code: "slug_invalid",
      message: "作品的链接名只能用英文小写、数字和连字符。",
    });
  }
  if (!project.title.trim()) {
    issues.push({ level: "error", path: at("title"), code: "title_required", message: "作品标题不能为空。" });
  }
  if (!Number.isFinite(project.order)) {
    issues.push({ level: "error", path: at("order"), code: "order_invalid", message: "排序必须是数字。" });
  }
  if (!project.body.trim()) {
    issues.push({
      level: "error",
      path: at("body"),
      code: "project_empty",
      message: "作品正文不能为空。",
      hint: "写一段项目介绍再保存。",
    });
  }
  if (project.link && !isSafeLinkUrl(project.link)) {
    issues.push({
      level: "error",
      path: at("link"),
      code: "link_invalid",
      message: "作品链接必须是 http(s)、mailto: 或以 / 开头的站内地址。",
      hint: "没有线上地址就留空。",
    });
  }
  const start = project.start?.trim() ?? "";
  const end = project.end?.trim() ?? "";
  if (start && !YEAR_MONTH.test(start)) {
    issues.push({
      level: "error",
      path: at("start"),
      code: "project_date_invalid",
      message: "开始月份必须是 YYYY-MM。",
      hint: "例如 2024-09。",
    });
  }
  if (end && end !== "present" && !YEAR_MONTH.test(end)) {
    issues.push({
      level: "error",
      path: at("end"),
      code: "project_date_invalid",
      message: "结束月份必须是 YYYY-MM，或者填 present 表示至今。",
    });
  }
  if (end && end !== "present" && !start) {
    issues.push({
      level: "warning",
      path: at("start"),
      code: "project_start_missing",
      message: "填了结束月份，最好也填上开始月份。",
    });
  }
  if (YEAR_MONTH.test(start) && YEAR_MONTH.test(end) && end < start) {
    issues.push({
      level: "warning",
      path: at("end"),
      code: "project_dates_order",
      message: "结束月份不能早于开始月份。",
    });
  }
  issues.push(...checkImage(project.cover, at("cover"), "封面"));
  if (project.lang && !isContentLangCode(project.lang)) {
    issues.push({
      level: "error",
      path: at("lang"),
      code: "lang_invalid",
      message: "主语言不是支持的语言代码。",
      hint: "例如 zh_CN、en、ko。",
    });
  }
  for (const [locale, translation] of Object.entries(project.translations ?? {})) {
    const tat = (field: string) => `projects/${project.slug || "(未命名)"}.${locale}.md#${field}`;
    if (!isContentLangCode(locale)) {
      issues.push({ level: "error", path: tat("lang"), code: "lang_invalid", message: "译文语言不是支持的语言代码。" });
    }
    if (project.lang && locale === project.lang) {
      issues.push({ level: "error", path: tat("lang"), code: "lang_duplicate", message: "译文语言不能与主语言相同。" });
    }
    if (!translation.title.trim()) {
      issues.push({ level: "error", path: tat("title"), code: "title_required", message: "译文标题不能为空。" });
    } else if (translation.title.length > 120) {
      issues.push({ level: "warning", path: tat("title"), code: "title_long", message: "译文标题超过 120 个字，列表里会被截断。" });
    }
    if (!translation.body.trim()) {
      issues.push({
        level: "error",
        path: tat("body"),
        code: "project_empty",
        message: "译文正文不能为空。",
        hint: "写一段译文项目介绍再保存。",
      });
    }
    if (translation.description.length > 200) {
      issues.push({ level: "warning", path: tat("description"), code: "description_long", message: "译文摘要超过 200 字，卡片上放不下。" });
    }
  }
  return issues;
}

export function validateProfile(profile: Profile): Issue[] {
  const issues: Issue[] = [];
  if (!profile.name.trim()) {
    issues.push({ level: "error", path: "profile.name", code: "name_required", message: "名字不能为空。" });
  }
  if (profile.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) {
    issues.push({ level: "warning", path: "profile.email", code: "email_invalid", message: "邮箱看起来不太对。" });
  }
  profile.social.forEach((link, index) => {
    if (!link.name.trim()) {
      issues.push({ level: "warning", path: `profile.social[${index}].name`, code: "social_name", message: "社交链接缺少名称。" });
    }
    if (link.url && !isWechatSocialName(link.name) && !isSafeLinkUrl(link.url)) {
      issues.push({
        level: "error",
        path: `profile.social[${index}].url`,
        code: "social_url",
        message: "社交链接必须是 http(s)、mailto: 或以 / 开头的站内地址。",
        hint: "微信条目的链接位置直接填微信号。",
      });
    }
  });
  issues.push(...checkImage(profile.avatar, "profile.avatar", "头像"));
  return issues;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateManifest(manifest: unknown): Issue[] {
  const issues: Issue[] = [];
  const need = (ok: boolean, path: string, message: string) => {
    if (!ok) issues.push({ level: "error", path, code: "manifest_invalid", message });
  };
  if (!isPlainRecord(manifest)) {
    need(false, ".site.json", ".site.json 必须是一个 JSON 对象。");
    return issues;
  }
  const m = manifest as Partial<SiteManifest> & Record<string, unknown>;
  const content = isPlainRecord(m.content) ? m.content : null;
  need(typeof m.name === "string" && m.name.trim() !== "", ".site.json#name", "缺少主题名称 name。");
  const nonEmptyString = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
  const safeRepoPath = (value: string): boolean => {
    if (
      value !== value.trim() ||
      value === "" ||
      value.startsWith("/") ||
      value.includes("\\") ||
      value.includes("?") ||
      value.includes("#") ||
      /[\u0000-\u001f\u007f]/.test(value)
    ) {
      return false;
    }
    const trimmed = value.replace(/\/+$/, "");
    return (
      trimmed !== "" &&
      trimmed.split("/").every((part) => {
        if (part === "" || part === "." || part === ".." || part.includes(":")) return false;
        try {
          const decoded = decodeURIComponent(part);
          if (decoded === "." || decoded === "..") return false;
          if (/[/\\?#\u0000-\u001f\u007f]/.test(decoded)) return false;
        } catch {
          return false;
        }
        return true;
      })
    );
  };
  const build = isPlainRecord(m.build) ? m.build : null;
  need(!!build, ".site.json#build", "缺少 build 配置。");
  if (build) {
    need(
      typeof build.packageManager === "string" && ["npm", "pnpm", "bun"].includes(build.packageManager),
      ".site.json#build.packageManager",
      "build.packageManager 必须是 npm、pnpm 或 bun。",
    );
    need(
      typeof build.node === "string" && build.node.trim() !== "" && !/[\u0000-\u001f]/.test(build.node),
      ".site.json#build.node",
      "build.node 必须是非空字符串。",
    );
    need(
      typeof build.command === "string" && build.command.trim() !== "" && !/[\u0000-\u001f]/.test(build.command),
      ".site.json#build.command",
      "build.command 必须是非空字符串。",
    );
    need(
      typeof build.output === "string" && safeRepoPath(build.output),
      ".site.json#build.output",
      "build.output 必须是不含 .. 的仓库相对目录。",
    );
    need(
      build.rewriteBase === undefined || typeof build.rewriteBase === "boolean",
      ".site.json#build.rewriteBase",
      "build.rewriteBase 必须是布尔值。",
    );
  }
  need(nonEmptyString(content?.posts), ".site.json#content.posts", "缺少文章目录。");
  need(nonEmptyString(content?.projects), ".site.json#content.projects", "缺少作品目录。");
  need(nonEmptyString(content?.profile), ".site.json#content.profile", "缺少个人资料文件路径。");
  if (nonEmptyString(content?.posts)) {
    need(safeRepoPath(content.posts), ".site.json#content.posts", "content.posts 必须是不含 .. 的仓库相对目录。");
  }
  if (nonEmptyString(content?.projects)) {
    need(safeRepoPath(content.projects), ".site.json#content.projects", "content.projects 必须是不含 .. 的仓库相对目录。");
  }
  if (nonEmptyString(content?.profile)) {
    need(safeRepoPath(content.profile), ".site.json#content.profile", "content.profile 必须是不含 .. 的仓库相对文件路径。");
  }
  const providesNotes =
    isPlainRecord(m.capabilities) &&
    Array.isArray(m.capabilities.provides) &&
    m.capabilities.provides.includes("notes");
  if (content && content.notes !== undefined) {
    need(
      nonEmptyString(content.notes),
      ".site.json#content.notes",
      "content.notes 必须是非空字符串。",
    );
    if (nonEmptyString(content.notes)) {
      need(safeRepoPath(content.notes), ".site.json#content.notes", "content.notes 必须是不含 .. 的仓库相对目录。");
    }
  }
  if (providesNotes) {
    need(
      !!content && nonEmptyString(content.notes),
      ".site.json#content.notes",
      "声明了 notes 能力但缺少 content.notes 目录。",
    );
  }
  need(Array.isArray(m.postFields) && m.postFields.length > 0, ".site.json#postFields", "缺少 postFields。");
  if (m.postFields !== undefined && Array.isArray(m.postFields)) {
    need(
      m.postFields.every((field) => nonEmptyString(field)),
      ".site.json#postFields",
      "postFields 必须只包含非空字符串。",
    );
  }
  if (m.projectFields !== undefined) {
    need(
      Array.isArray(m.projectFields) && m.projectFields.every((field) => nonEmptyString(field)),
      ".site.json#projectFields",
      "projectFields 必须是非空字符串数组。",
    );
  }
  const profileValue = nonEmptyString(content?.profile) ? content.profile.replace(/^\/+|\/+$/g, "") : "";
  if (profileValue) {
    need(
      profileValue !== "src/data/site.json",
      ".site.json#content.profile",
      "content.profile 不能指向站点设置文件 src/data/site.json。",
    );
    need(
      profileValue.startsWith("src/data/") && !profileValue.startsWith("src/data/site.json/"),
      ".site.json#content.profile",
      "content.profile 必须位于 src/data/ 下，不能指向受保护路径。",
    );
    for (const key of ["posts", "projects", "notes"] as const) {
      const dirValue = nonEmptyString(content?.[key]) ? content[key]!.replace(/^\/+|\/+$/g, "") : "";
      if (dirValue) {
        need(
          profileValue !== dirValue,
          ".site.json#content.profile",
          `content.profile 不能与 content.${key} 目录相同。`,
        );
      }
    }
  }
  for (const key of ["posts", "projects", "notes"] as const) {
    if (!nonEmptyString(content?.[key])) continue;
    const value = content[key]!.replace(/^\/+|\/+$/g, "");
    need(
      !/^(?:\.github|\.git|\.colophon|scripts|docs)(?:\/|$)/.test(value),
      `.site.json#content.${key}`,
      `content.${key} 不能指向 .github、.git、.colophon、scripts 或 docs。`,
    );
  }
  if (m.capabilities !== undefined) {
    const caps = isPlainRecord(m.capabilities) ? m.capabilities : null;
    need(!!caps, ".site.json#capabilities", "capabilities 必须是对象。");
    if (caps) {
      need(
        caps.catalog === undefined || (typeof caps.catalog === "number" && Number.isFinite(caps.catalog)),
        ".site.json#capabilities.catalog",
        "capabilities.catalog 必须是数字。",
      );
      need(
        caps.provides === undefined ||
          (Array.isArray(caps.provides) && caps.provides.every((id) => typeof id === "string" && id !== "")),
        ".site.json#capabilities.provides",
        "capabilities.provides 必须是字符串数组。",
      );
    }
  }
  if (m.languages !== undefined) {
    need(
      Array.isArray(m.languages) &&
        m.languages.every((lang) => typeof lang === "string" && /^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(lang)),
      ".site.json#languages",
      "languages 必须是语言代码（如 zh_CN、en）数组。",
    );
  }
  if (m.options !== undefined) {
    if (!Array.isArray(m.options)) {
      need(false, ".site.json#options", "options 必须是数组。");
    } else {
      const seenOptionKeys = new Set<string>();
      m.options.forEach((raw, index) => {
        const basePath = `.site.json#options[${index}]`;
        if (!isPlainRecord(raw)) {
          need(false, basePath, "options 的每一项都必须是对象。");
          return;
        }
        const option = raw as Record<string, unknown>;
        const key = option.key;
        const keyOk =
          nonEmptyString(key) &&
          key.length <= 120 &&
          key.split(".").every((part) => part !== "" && /^[A-Za-z0-9_-]+$/.test(part)) &&
          !key.split(".").some((part) => ["__proto__", "prototype", "constructor"].includes(part));
        need(keyOk, `${basePath}.key`, "选项缺少合法的 key。");
        if (keyOk && typeof key === "string") {
          need(!seenOptionKeys.has(key), `${basePath}.key`, `选项 key 重复：${key}。`);
          seenOptionKeys.add(key);
        }
        need(nonEmptyString(option.label), `${basePath}.label`, "选项缺少 label。");
        if (option.labelEn !== undefined) need(typeof option.labelEn === "string", `${basePath}.labelEn`, "labelEn 必须是字符串。");
        const type = option.type;
        need(
          typeof type === "string" && ["number", "string", "boolean", "select", "image"].includes(type),
          `${basePath}.type`,
          "选项 type 必须是 number、string、boolean、select 或 image。",
        );
        const defaultOk =
          (type === "number" && typeof option.default === "number" && Number.isFinite(option.default)) ||
          (type === "boolean" && typeof option.default === "boolean") ||
          ((type === "string" || type === "select" || type === "image") && typeof option.default === "string");
        need(defaultOk, `${basePath}.default`, "选项 default 与 type 不匹配。");
        if (option.choices !== undefined) {
          const choicesOk =
            Array.isArray(option.choices) &&
            option.choices.every(
              (choice: unknown) =>
                isPlainRecord(choice) &&
                typeof choice.value === "string" &&
                choice.value !== "" &&
                nonEmptyString(choice.label) &&
                (choice.labelEn === undefined || typeof choice.labelEn === "string"),
            );
          need(
            type === "select" ? Array.isArray(option.choices) && choicesOk : choicesOk,
            `${basePath}.choices`,
            "choices 必须是 { value, label } 对象数组。",
          );
        }
        for (const numeric of ["min", "max", "step"] as const) {
          if (option[numeric] !== undefined) {
            need(
              typeof option[numeric] === "number" && Number.isFinite(option[numeric]),
              `${basePath}.${numeric}`,
              `${numeric} 必须是有限数字。`,
            );
          }
        }
        if (option.group !== undefined) {
          need(
            typeof option.group === "string" && ["look", "content", "features", "identity", "menu"].includes(option.group),
            `${basePath}.group`,
            "选项 group 不合法。",
          );
        }
        for (const textField of ["hint", "hintEn", "requires"] as const) {
          if (option[textField] !== undefined) {
            need(typeof option[textField] === "string", `${basePath}.${textField}`, `${textField} 必须是字符串。`);
          }
        }
        if (typeof option.min === "number" && typeof option.max === "number") {
          need(option.min <= option.max, `${basePath}.min`, "选项 min 不能大于 max。");
        }
      });
    }
  }
  if (m.routes !== undefined) {
    if (!Array.isArray(m.routes)) {
      need(false, ".site.json#routes", "routes 必须是数组。");
    } else {
      const seenRoutes = new Set<string>();
      m.routes.forEach((route, index) => {
        const basePath = `.site.json#routes[${index}]`;
        if (!isPlainRecord(route)) {
          need(false, basePath, "routes 的每一项都必须是对象。");
          return;
        }
        const path = route.path;
        need(
          typeof path === "string" && path.startsWith("/") && !path.includes("?") && !path.includes("#") && !/[\u0000-\u001f]/.test(path),
          `${basePath}.path`,
          "route.path 必须是以 / 开头的站内路径。",
        );
        if (typeof path === "string" && path.startsWith("/")) {
          need(!seenRoutes.has(path), `${basePath}.path`, `route.path 重复：${path}。`);
          seenRoutes.add(path);
        }
        need(nonEmptyString(route.label), `${basePath}.label`, "route 缺少 label。");
        if (route.labelEn !== undefined) need(typeof route.labelEn === "string", `${basePath}.labelEn`, "labelEn 必须是字符串。");
      });
    }
  }
  return issues;
}

/** 解析任意值中的 .site.json；形状不符合契约时抛出统一的 invalid_manifest。 */
export function parseManifestValue(value: unknown): SiteManifest {
  if (!isPlainRecord(value)) {
    throw new CoreError("invalid_manifest", ".site.json 必须是一个 JSON 对象。");
  }
  const issues = validateManifest(value).filter((issue) => issue.level === "error");
  if (issues.length > 0) {
    throw new CoreError("invalid_manifest", `.site.json 结构不正确：${issues[0]?.message ?? "格式不对"}`, {
      details: { issues },
    });
  }
  return value as unknown as SiteManifest;
}

/** 解析 .site.json 文本；JSON 损坏或不是对象时抛出 invalid_manifest。 */
export function parseManifestText(raw: string): SiteManifest {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw new CoreError("invalid_manifest", ".site.json 不是合法的 JSON。");
  }
  return parseManifestValue(parsed);
}

function checkImage(value: string, path: string, label: string): Issue[] {
  if (!value) return [];
  if (isSafeAssetUrl(value)) return [];
  return [
    {
      level: "error",
      path,
      code: "image_invalid",
      message: `${label}必须是 http(s) 链接或以 / 开头的站内路径。`,
    },
  ];
}
