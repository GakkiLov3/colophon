import { CoreError } from "./errors";
import type { Issue, SiteManifest, SiteOption } from "./types";
import { isSafeAssetUrl, isSafeLinkUrl } from "./url";

/**
 * 站点选项住在 src/data/site.json 里，key 支持点号路径（"features.rss"）。
 * 主题声明它能读哪些（.site.json#options），应用只渲染这些。
 */

const FORBIDDEN_PATH_PARTS = new Set(["__proto__", "prototype", "constructor"]);
const SECRET_FIELD = /^(?:key|api_?key|access_?token|refresh_?token|token|secret|client_?secret|password|passwd|credential|credentials|private_?key|authorization)$/i;

/** 内置主题曾声明过的选项；换主题后隐藏值仍允许保留。 */
const HIDDEN_THEME_OPTION_KEYS = new Set([
  "themeColorHue",
  "postsPerPage",
  "features.rss",
  "features.katex",
  "banner.src",
  "banner.position",
]);

/**
 * 内置主题隐藏选项的 canonical schema：只校验当前主题 manifest 未声明的隐藏键
 * （如 Sphere 下的 themeColorHue、banner.src）；manifest 已声明的键沿用其 schema / capability 规则。
 */
function validateHiddenThemeOption(
  key: string,
  stored: unknown,
  issues: Issue[],
): void {
  const path = `site.json#${key}`;
  const rejectType = (message: string) => {
    issues.push({ level: "error", path, code: "option_type", message });
  };
  if (key === "themeColorHue") {
    if (typeof stored !== "number" || !Number.isFinite(stored)) {
      rejectType("「主题色」应该是数字。");
    } else if (stored < 0 || stored > 360) {
      issues.push({ level: "error", path, code: "option_range", message: "「主题色」应在 0 到 360 之间。" });
    }
    return;
  }
  if (key === "postsPerPage") {
    if (typeof stored !== "number" || !Number.isFinite(stored) || !Number.isInteger(stored)) {
      rejectType("「每页文章数」应该是整数。");
    } else if (stored < 1 || stored > 50) {
      issues.push({ level: "error", path, code: "option_range", message: "「每页文章数」应在 1 到 50 之间。" });
    }
    return;
  }
  if (key === "features.rss" || key === "features.katex") {
    if (typeof stored !== "boolean") {
      rejectType(key === "features.rss" ? "「RSS 订阅」应该是开或关。" : "「数学公式（KaTeX）」应该是开或关。");
    }
    return;
  }
  if (key === "banner.src") {
    if (typeof stored !== "string") {
      rejectType("「头图」应该是图片地址。");
    } else if (stored.trim() !== "" && !isSafeAssetUrl(stored)) {
      rejectType("「头图」必须是 http(s) 图片地址或以 / 开头的站内路径。");
    }
    return;
  }
  if (key === "banner.position") {
    if (typeof stored !== "string" || !["top", "center", "bottom"].includes(stored)) {
      rejectType("「头图位置」只能是 top、center 或 bottom。");
    }
  }
}

const SITE_LEVEL_ALLOWED_PATHS = new Set([
  "lang",
  "shareImage",
  "identity",
  "identity.logo",
  "identity.favicon",
  "identity.footer",
  "menu",
  "features",
  "features.robots",
  "analytics",
  "analytics.id",
  "analytics.showOnSite",
  "verification",
  "verification.google",
  "verification.bing",
]);

function splitPath(path: string): string[] {
  const parts = path.split(".").filter(Boolean);
  if (parts.some((part) => FORBIDDEN_PATH_PARTS.has(part))) return [];
  return parts;
}

export function readOption(options: Record<string, unknown>, key: string): unknown {
  let current: unknown = options;
  for (const part of splitPath(key)) {
    if (!current || typeof current !== "object") return undefined;
    if (!Object.prototype.hasOwnProperty.call(current, part)) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

export function writeOption(
  options: Record<string, unknown>,
  key: string,
  value: unknown,
): Record<string, unknown> {
  const parts = splitPath(key);
  if (parts.length === 0) return options;
  const root: Record<string, unknown> = { ...options };
  let current = root;
  for (const part of parts.slice(0, -1)) {
    const next = current[part];
    current[part] = isPlainObject(next) ? { ...next } : {};
    current = current[part] as Record<string, unknown>;
  }
  current[parts[parts.length - 1]!] = value;
  return root;
}

/** 用户设过的值优先；没有就用主题声明的默认值 */
export function optionValue(option: SiteOption, options: Record<string, unknown>): string | number | boolean {
  const stored = readOption(options, option.key);
  if (option.type === "number") {
    if (typeof stored === "number" && Number.isFinite(stored)) return stored;
    const fallback = typeof option.default === "number" ? option.default : Number(option.default);
    return Number.isFinite(fallback) ? fallback : 0;
  }
  if (option.type === "boolean") {
    return typeof stored === "boolean" ? stored : Boolean(option.default);
  }
  if (option.type === "select") {
    const value = typeof stored === "string" ? stored : String(option.default ?? "");
    const choices = Array.isArray(option.choices) ? option.choices : [];
    const allowed = choices.map((choice) => choice.value);
    return allowed.length === 0 || allowed.includes(value) ? value : String(option.default ?? allowed[0] ?? "");
  }
  return typeof stored === "string" ? stored : String(option.default ?? "");
}

/** 主题是否声明提供某项能力（未声明 requires 的选项始终受支持） */
export function optionSupported(manifest: SiteManifest, option: SiteOption): boolean {
  if (!option.requires) return true;
  const provides = manifest.capabilities?.provides;
  return Array.isArray(provides) && provides.includes(option.requires);
}

function declaredOptions(manifest: SiteManifest): SiteOption[] {
  return (Array.isArray(manifest.options) ? manifest.options : []).filter(
    (option): option is SiteOption =>
      !!option && typeof option === "object" && !Array.isArray(option) && typeof (option as SiteOption).key === "string",
  );
}

/** 用户设过的、且主题声明过并确实支持的那部分，组成一份"当前生效值" */
export function effectiveOptions(manifest: SiteManifest, options: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const option of declaredOptions(manifest)) {
    if (!optionSupported(manifest, option)) continue;
    result[option.key] = optionValue(option, options);
  }
  return result;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * 把局部选项补丁叠到现有选项上：identity / menu 支持 null 清空，
 * 非法类型保留下来交给 validateOptions / validateIdentityAndMenu 报错。
 */
function assertNoForbiddenKeys(value: unknown, depth = 0): void {
  if (depth > 40) throw new CoreError("invalid_input", "站点设置嵌套过深。");
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) assertNoForbiddenKeys(item, depth + 1);
    return;
  }
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    const segments = key.split(".");
    if (key.trim() === "" || segments.some((part) => part === "" || FORBIDDEN_PATH_PARTS.has(part))) {
      throw new CoreError("invalid_input", "站点设置包含不允许的字段名。");
    }
    assertNoForbiddenKeys(item, depth + 1);
  }
}

function deepMergeObjects(
  base: Record<string, unknown>,
  patch: Record<string, unknown>,
  depth = 0,
): Record<string, unknown> {
  if (depth > 40) throw new CoreError("invalid_input", "站点设置嵌套过深。");
  const result: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    if (FORBIDDEN_PATH_PARTS.has(key)) {
      throw new CoreError("invalid_input", "站点设置包含不允许的字段名。");
    }
    const current = result[key];
    result[key] =
      isPlainObject(current) && isPlainObject(value)
        ? deepMergeObjects(current, value, depth + 1)
        : value;
  }
  return result;
}

/**
 * 把局部选项补丁叠到现有选项上：
 * - identity / menu 支持 null 清空，identity 的局部字段补丁保留其他字段；
 * - 普通对象按深合并保留未提到的兄弟键（数组整体替换）；
 * - 非法类型与未知字段保留给 validateOptions / validateIdentityAndMenu 报错。
 */
export function applyOptionPatch(
  base: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  assertNoForbiddenKeys(patch);
  let merged = base;
  for (const [key, value] of Object.entries(patch)) {
    if (key === "identity") {
      if (value === undefined || value === null) {
        const next = { ...merged };
        delete next.identity;
        merged = next;
        continue;
      }
      if (!isPlainObject(value)) {
        merged = { ...merged, identity: value };
        continue;
      }
      const current = isPlainObject(merged.identity) ? { ...merged.identity } : {};
      const nextIdentity: Record<string, unknown> = { ...current };
      for (const [field, raw] of Object.entries(value)) {
        if (raw === undefined) continue;
        if (field === "logo" || field === "favicon" || field === "footer") {
          if (raw === null || (typeof raw === "string" && raw.trim() === "")) {
            delete nextIdentity[field];
            continue;
          }
          nextIdentity[field] = typeof raw === "string" ? raw.trim() : raw;
          continue;
        }
        nextIdentity[field] = raw;
      }
      if (Object.keys(nextIdentity).length === 0) {
        const next = { ...merged };
        delete next.identity;
        merged = next;
      } else {
        merged = { ...merged, identity: nextIdentity };
      }
      continue;
    }
    if (key === "menu") {
      if (value === undefined || value === null || (Array.isArray(value) && value.length === 0)) {
        const next = { ...merged };
        delete next.menu;
        merged = next;
        continue;
      }
      if (Array.isArray(value)) {
        merged = {
          ...merged,
          menu: value.map((item) =>
            isPlainObject(item)
              ? {
                  ...item,
                  ...(typeof item.label === "string" ? { label: item.label.trim() } : {}),
                  ...(typeof item.href === "string" ? { href: item.href.trim() } : {}),
                }
              : item,
          ),
        };
      } else {
        merged = { ...merged, menu: value };
      }
      continue;
    }
    if (value === undefined) continue;
    const existing = readOption(merged, key);
    merged = writeOption(
      merged,
      key,
      isPlainObject(existing) && isPlainObject(value) ? deepMergeObjects(existing, value) : value,
    );
  }
  return merged;
}

export interface PreparedOptionsUpdate {
  options: Record<string, unknown>;
  issues: Issue[];
}

/** 校验并合并站点/主题选项补丁，供工作台与 MCP 共用。 */
export function prepareOptionsUpdate(
  manifest: SiteManifest,
  current: Record<string, unknown>,
  patch: Record<string, unknown>,
): PreparedOptionsUpdate {
  if (!isPlainObject(patch)) throw new CoreError("invalid_input", "站点设置格式不对。");
  assertNoForbiddenKeys(current);
  const merged = applyOptionPatch(current, patch);
  const normalized = normalizeLangOption(merged, manifest);
  const issues = [
    ...validateOptions(normalized, manifest),
    ...validateIdentityAndMenu(normalized, manifest),
  ];
  if (patch.lang !== undefined) {
    const langIssue = validateLangOption(patch.lang, manifest);
    if (langIssue) issues.push(langIssue);
  }
  return { options: normalized, issues };
}

function collectLeafPaths(value: unknown, prefix: string, out: string[]): void {
  if (!isPlainObject(value)) {
    if (prefix) out.push(prefix);
    return;
  }
  const entries = Object.entries(value).filter(([, item]) => item !== undefined);
  if (entries.length === 0) {
    if (prefix) out.push(prefix);
    return;
  }
  for (const [key, item] of entries) {
    collectLeafPaths(item, prefix ? `${prefix}.${key}` : key, out);
  }
}

/** 换主题时只保留目标主题仍认识的选项（以及站点级 / 隐藏内置键），避免旧主题的自定义键卡死校验。 */
export function pruneOptionsForManifest(options: Record<string, unknown>, manifest: SiteManifest): Record<string, unknown> {
  const allowed = new Set<string>([...SITE_LEVEL_ALLOWED_PATHS, ...HIDDEN_THEME_OPTION_KEYS]);
  for (const option of declaredOptions(manifest)) allowed.add(option.key);
  const leaves: string[] = [];
  collectLeafPaths(options, "", leaves);
  let next: Record<string, unknown> = {};
  for (const leaf of leaves) {
    if (!allowed.has(leaf)) continue;
    if (leaf.split(".").some((part) => FORBIDDEN_PATH_PARTS.has(part) || SECRET_FIELD.test(part))) continue;
    next = writeOption(next, leaf, readOption(options, leaf));
  }
  return next;
}

/** 校验 site.json 的站点级结构、白名单与敏感字段，防止把未知设置或凭据写进公开仓库。 */
function validateSiteSettingPaths(options: Record<string, unknown>, manifest: SiteManifest, issues: Issue[]): void {
  const allowed = new Set<string>([...SITE_LEVEL_ALLOWED_PATHS, ...HIDDEN_THEME_OPTION_KEYS]);
  for (const option of declaredOptions(manifest)) allowed.add(option.key);

  const leaves: string[] = [];
  collectLeafPaths(options, "", leaves);
  for (const path of leaves) {
    const segments = path.split(".");
    const fullPath = `site.json#${path}`;
    if (segments.some((part) => FORBIDDEN_PATH_PARTS.has(part))) {
      issues.push({
        level: "error",
        path: fullPath,
        code: "option_unknown",
        message: `站点设置里有不认识的字段：${path}。`,
      });
      continue;
    }
    if (segments.some((part) => SECRET_FIELD.test(part))) {
      issues.push({
        level: "error",
        path: fullPath,
        code: "secret_field",
        message: "站点设置不能包含 key、token、secret 等凭据字段；凭据不要写进公开仓库。",
        hint: "GoatCounter 只读 key 只保存在浏览器 sessionStorage，不写入 site.json。",
      });
      continue;
    }
    if (!allowed.has(path)) {
      issues.push({
        level: "error",
        path: fullPath,
        code: "option_unknown",
        message: `站点设置里有不认识的字段：${path}。`,
      });
    }
  }

  const objectSetting = (key: string, label: string): Record<string, unknown> | null => {
    const value = options[key];
    if (value === undefined) return null;
    if (!isPlainObject(value)) {
      issues.push({ level: "error", path: `site.json#${key}`, code: "option_type", message: `「${label}」应该是一个设置对象。` });
      return null;
    }
    return value;
  };
  const features = objectSetting("features", "功能开关");
  if (features && features.robots !== undefined && typeof features.robots !== "boolean") {
    issues.push({ level: "error", path: "site.json#features.robots", code: "option_type", message: "「robots.txt」应该是开或关。" });
  }
  const analytics = objectSetting("analytics", "访问统计");
  if (analytics) {
    if (analytics.id !== undefined) {
      if (typeof analytics.id !== "string" || (analytics.id.trim() !== "" && !/^[a-z0-9-]+$/i.test(analytics.id.trim()))) {
        issues.push({ level: "error", path: "site.json#analytics.id", code: "option_type", message: "GoatCounter 站点代码只能包含字母、数字和连字符。" });
      }
    }
    if (analytics.showOnSite !== undefined && typeof analytics.showOnSite !== "boolean") {
      issues.push({ level: "error", path: "site.json#analytics.showOnSite", code: "option_type", message: "「在文章页显示阅读数」应该是开或关。" });
    }
  }
  const verification = objectSetting("verification", "站长验证");
  if (verification) {
    for (const key of ["google", "bing"] as const) {
      if (verification[key] !== undefined && typeof verification[key] !== "string") {
        issues.push({ level: "error", path: `site.json#verification.${key}`, code: "option_type", message: `站长验证码 ${key} 应该是文字。` });
      }
    }
  }
  if (options.shareImage !== undefined) {
    if (typeof options.shareImage !== "string") {
      issues.push({ level: "error", path: "site.json#shareImage", code: "option_type", message: "站点分享图应该是图片地址。" });
    } else if (options.shareImage.trim() !== "" && !isSafeAssetUrl(options.shareImage)) {
      issues.push({ level: "error", path: "site.json#shareImage", code: "option_type", message: "站点分享图必须是 http(s) 图片地址或以 / 开头的站内路径。" });
    }
  }
}

export function validateOptions(options: Record<string, unknown>, manifest: SiteManifest): Issue[] {
  const issues: Issue[] = [];
  const declaredKeys = new Set<string>(declaredOptions(manifest).map((option) => option.key));
  for (const option of declaredOptions(manifest)) {
    const stored = readOption(options, option.key);
    if (stored === undefined) continue;
    if (!optionSupported(manifest, option)) {
      if (option.type === "image" && typeof stored === "string" && stored.trim() !== "" && !isSafeAssetUrl(stored)) {
        issues.push({
          level: "error",
          path: `site.json#${option.key}`,
          code: "option_image",
          message: `「${option.label}」必须是 http(s) 图片地址或以 / 开头的站内路径。`,
        });
      }
      continue;
    }
    const path = `site.json#${option.key}`;
    if (option.type === "number" && (typeof stored !== "number" || !Number.isFinite(stored))) {
      issues.push({ level: "error", path, code: "option_type", message: `「${option.label}」应该是数字。` });
    }
    if (option.type === "number" && typeof stored === "number" && Number.isFinite(stored)) {
      if (option.min !== undefined && stored < option.min) {
        issues.push({ level: "error", path, code: "option_range", message: `「${option.label}」不能小于 ${option.min}。` });
      }
      if (option.max !== undefined && stored > option.max) {
        issues.push({ level: "error", path, code: "option_range", message: `「${option.label}」不能大于 ${option.max}。` });
      }
      if (option.step !== undefined && option.step > 0) {
        const base = option.min ?? 0;
        const steps = (stored - base) / option.step;
        if (Math.abs(steps - Math.round(steps)) > 1e-9) {
          issues.push({
            level: "error",
            path,
            code: "option_step",
            message: `「${option.label}」必须按 ${option.step} 递增。`,
          });
        }
      }
    }
    if (option.type === "boolean" && typeof stored !== "boolean") {
      issues.push({ level: "error", path, code: "option_type", message: `「${option.label}」应该是开或关。` });
    }
    if ((option.type === "string" || option.type === "image") && typeof stored !== "string") {
      issues.push({
        level: "error",
        path,
        code: "option_type",
        message: option.type === "image" ? `「${option.label}」应该是图片地址。` : `「${option.label}」应该是文字。`,
      });
    }
    if (option.type === "image" && typeof stored === "string" && stored.trim() !== "" && !isSafeAssetUrl(stored)) {
      issues.push({
        level: "error",
        path,
        code: "option_type",
        message: `「${option.label}」必须是 http(s) 图片地址或以 / 开头的站内路径。`,
      });
    }
    if (option.type === "select") {
      const choices = Array.isArray(option.choices) ? option.choices : [];
      const allowed = choices.map((choice) => choice.value);
      if (typeof stored !== "string" || (allowed.length > 0 && !allowed.includes(stored))) {
        issues.push({
          level: "error",
          path,
          code: "option_type",
          message: `「${option.label}」的取值不在主题提供的范围里。`,
        });
      }
    }
  }
  for (const key of HIDDEN_THEME_OPTION_KEYS) {
    if (declaredKeys.has(key)) continue;
    const stored = readOption(options, key);
    if (stored !== undefined) validateHiddenThemeOption(key, stored, issues);
  }
  validateSiteSettingPaths(options, manifest, issues);
  if (options.lang !== undefined) {
    const langIssue = validateLangOption(options.lang, manifest);
    if (langIssue) issues.push(langIssue);
  }
  return issues;
}

const MENU_MAX = 8;

/** identity / menu 这两个结构不是"主题偏好"，是站点内容，单独校验 */
export function validateIdentityAndMenu(options: Record<string, unknown>, manifest: SiteManifest): Issue[] {
  const issues: Issue[] = [];

  const identity = options.identity;
  if (identity !== undefined) {
    if (!isPlainObject(identity)) {
      issues.push({ level: "error", path: "site.json#identity", code: "identity_invalid", message: "站点身份格式不对。" });
    } else {
      for (const key of ["logo", "favicon", "footer"] as const) {
        const value = (identity as Record<string, unknown>)[key];
        if (value !== undefined && typeof value !== "string") {
          issues.push({
            level: "error",
            path: `site.json#identity.${key}`,
            code: "identity_invalid",
            message: `站点身份里的 ${key} 应该是文字。`,
          });
        }
        if (
          (key === "logo" || key === "favicon") &&
          typeof value === "string" &&
          value.trim() !== "" &&
          !isSafeAssetUrl(value)
        ) {
          issues.push({
            level: "error",
            path: `site.json#identity.${key}`,
            code: "identity_invalid",
            message: `站点身份里的 ${key} 必须是 http(s) 图片地址或以 / 开头的站内路径。`,
          });
        }
      }
    }
  }

  const menu = options.menu;
  if (menu !== undefined) {
    if (!Array.isArray(menu)) {
      issues.push({ level: "error", path: "site.json#menu", code: "menu_invalid", message: "菜单应该是一个列表。" });
    } else {
      if (menu.length > MENU_MAX) {
        issues.push({
          level: "warning",
          path: "site.json#menu",
          code: "menu_long",
          message: `菜单超过 ${MENU_MAX} 项，导航会放不下。`,
        });
      }
      const allowed = new Set(
        (Array.isArray(manifest.routes) ? manifest.routes : [])
          .map((route) => (route && typeof route === "object" ? (route as { path?: unknown }).path : undefined))
          .filter((path): path is string => typeof path === "string"),
      );
      menu.forEach((item, index) => {
        const link = item as Record<string, unknown>;
        if (!link || typeof link.label !== "string" || link.label.trim() === "") {
          issues.push({
            level: "error",
            path: `site.json#menu[${index}].label`,
            code: "menu_invalid",
            message: "菜单项缺少名字。",
          });
          return;
        }
        if (typeof link.href !== "string" || link.href.trim() === "") {
          issues.push({
            level: "error",
            path: `site.json#menu[${index}].href`,
            code: "menu_invalid",
            message: `「${link.label}」没有选目标页面。`,
          });
          return;
        }
        if (!isSafeLinkUrl(link.href)) {
          issues.push({
            level: "error",
            path: `site.json#menu[${index}].href`,
            code: "menu_invalid",
            message: `「${link.label}」的链接格式不安全。`,
          });
          return;
        }
        if (allowed.size > 0 && !allowed.has(link.href)) {
          issues.push({
            level: "error",
            path: `site.json#menu[${index}].href`,
            code: "menu_target",
            message: `「${link.label}」指向的页面这套主题没有。`,
          });
        }
        for (const field of Object.keys(link)) {
          if (field === "label" || field === "href") continue;
          issues.push({
            level: "error",
            path: `site.json#menu[${index}].${field}`,
            code: SECRET_FIELD.test(field) ? "secret_field" : "menu_invalid",
            message: SECRET_FIELD.test(field)
              ? "菜单项不能包含 key、token、secret 等凭据字段。"
              : `菜单项里有不认识的字段：${field}。`,
          });
        }
      });
    }
  }

  return issues;
}

export function validateLangOption(value: unknown, manifest: SiteManifest): Issue | null {
  const languages = Array.isArray(manifest.languages) ? manifest.languages : [];
  if (typeof value !== "string" || !/^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(value)) {
    return { level: "error", path: "site.json#lang", code: "option_type", message: "站点默认语言必须是有效的语言代码。" };
  }
  if (languages.length > 0 && !languages.includes(value)) {
    return {
      level: "error",
      path: "site.json#lang",
      code: "lang_unsupported",
      message: "这套主题不支持这个站点默认语言。",
    };
  }
  return null;
}

/** 读取旧 site.json 或换主题合并后，丢掉目标主题不支持的语言，避免多生成不存在的外壳。 */
export function normalizeLangOption(
  options: Record<string, unknown>,
  manifest: SiteManifest,
): Record<string, unknown> {
  if (options.lang === undefined) return options;
  const languages = Array.isArray(manifest.languages) ? manifest.languages : [];
  if (typeof options.lang === "string" && options.lang.trim() !== "" && (!languages.length || languages.includes(options.lang))) {
    return options;
  }
  const next = { ...options };
  delete next.lang;
  return next;
}

const normalizeRoute = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed || trimmed === "/") return "/";
  const leading = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return leading.replace(/\/+$/, "") || "/";
};

const LEGACY_ROUTE_MAP: Record<string, string> = {
  "/blog": "/posts",
  "/work": "/projects",
};

/**
 * 换主题或更新主题时剪掉指向新主题没有的页面的菜单项，同时兼容旧路径（无尾斜杠、/blog→/posts/）。
 * 返回剪过的菜单；全被剪掉时返回空数组（调用方决定要不要删掉 menu 字段）。
 */
export function pruneMenu(menu: unknown, routes: { path: string }[] | undefined): unknown[] {
  if (!Array.isArray(menu)) return [];
  const byNorm = new Map<string, string>();
  for (const route of Array.isArray(routes) ? routes : []) {
    if (!route || typeof route !== "object" || typeof (route as { path?: unknown }).path !== "string") continue;
    byNorm.set(normalizeRoute(route.path), route.path);
  }
  if (byNorm.size === 0) return menu;

  const seen = new Set<string>();
  const kept: unknown[] = [];
  for (const item of menu) {
    if (!item || typeof item !== "object") continue;
    const rawHref = (item as { href?: unknown }).href;
    if (typeof rawHref !== "string" || !rawHref.trim()) continue;
    const norm = normalizeRoute(rawHref);
    const mapped =
      byNorm.get(norm) ??
      (LEGACY_ROUTE_MAP[norm] ? byNorm.get(LEGACY_ROUTE_MAP[norm]) : undefined);
    if (!mapped || seen.has(mapped)) continue;
    seen.add(mapped);
    kept.push(mapped === rawHref ? item : { ...(item as Record<string, unknown>), href: mapped });
  }
  return kept;
}
