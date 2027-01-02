// Pure version-bump and bilingual release-notes helpers (no filesystem I/O).

const SEMVER_RE = /^\d+\.\d+\.\d+$/;

export function validateVersion(version) {
  const clean = String(version ?? "").trim().replace(/^v/, "");
  if (!SEMVER_RE.test(clean)) {
    throw new Error(`Invalid version "${version}": expected X.Y.Z (e.g. 1.0.4)`);
  }
  return clean;
}

function replaceExactlyOnce(source, regex, replacement, label) {
  const flags = regex.flags.includes("g") ? regex.flags : `${regex.flags}g`;
  const matcher = new RegExp(regex.source, flags);
  const matches = [...source.matchAll(matcher)];
  if (matches.length !== 1) {
    throw new Error(`Expected exactly 1 match for ${label}, found ${matches.length}`);
  }
  return source.replace(regex, replacement);
}

/**
 * Single-source version targets synchronized on every release.
 * Every target matches the assertions in `web/test/audit-102.test.ts` plus `Cargo.lock`.
 */
export const VERSION_TARGETS = [
  {
    path: "core/package.json",
    update: (src, v) => replaceExactlyOnce(src, /("version":\s*")\d+\.\d+\.\d+(")/, `$1${v}$2`, "core/package.json version"),
  },
  {
    path: "mcp/package.json",
    update: (src, v) => replaceExactlyOnce(src, /("version":\s*")\d+\.\d+\.\d+(")/, `$1${v}$2`, "mcp/package.json version"),
  },
  {
    path: "web/package.json",
    update: (src, v) => replaceExactlyOnce(src, /("version":\s*")\d+\.\d+\.\d+(")/, `$1${v}$2`, "web/package.json version"),
  },
  {
    path: "desktop/src-tauri/tauri.conf.json",
    update: (src, v) =>
      replaceExactlyOnce(src, /("version":\s*")\d+\.\d+\.\d+(")/, `$1${v}$2`, "desktop/src-tauri/tauri.conf.json version"),
  },
  {
    path: "desktop/src-tauri/Cargo.toml",
    update: (src, v) =>
      replaceExactlyOnce(
        src,
        /(\[package\][\s\S]*?name = "colophon-desktop"\r?\nversion = ")\d+\.\d+\.\d+(")/,
        `$1${v}$2`,
        "desktop/src-tauri/Cargo.toml version",
      ),
  },
  {
    path: "desktop/src-tauri/Cargo.lock",
    update: (src, v) =>
      replaceExactlyOnce(
        src,
        /(name = "colophon-desktop"\r?\nversion = ")\d+\.\d+\.\d+(")/,
        `$1${v}$2`,
        "desktop/src-tauri/Cargo.lock colophon-desktop version",
      ),
  },
  {
    path: "core/src/github.ts",
    update: (src, v) =>
      replaceExactlyOnce(src, /(export const CORE_VERSION = ")\d+\.\d+\.\d+(";)/, `$1${v}$2`, "core/src/github.ts CORE_VERSION"),
  },
  {
    path: "mcp/src/config.ts",
    update: (src, v) =>
      replaceExactlyOnce(src, /(export const SERVER_VERSION = ")\d+\.\d+\.\d+(";)/, `$1${v}$2`, "mcp/src/config.ts SERVER_VERSION"),
  },
  {
    path: "web/src/lib/feedback.ts",
    update: (src, v) =>
      replaceExactlyOnce(src, /(export const APP_VERSION = ")\d+\.\d+\.\d+(";)/, `$1${v}$2`, "web/src/lib/feedback.ts APP_VERSION"),
  },
  {
    path: "scripts/verify-release-lib.mjs",
    update: (src, v) =>
      replaceExactlyOnce(
        src,
        /(export const EXPECTED_VERSION = ")\d+\.\d+\.\d+(";)/,
        `$1${v}$2`,
        "scripts/verify-release-lib.mjs EXPECTED_VERSION",
      ),
  },
  {
    path: "SECURITY.md",
    update: (src, v) => {
      const en = replaceExactlyOnce(src, /(\(currently `)\d+\.\d+\.\d+(`\))/, `$1${v}$2`, "SECURITY.md English version");
      return replaceExactlyOnce(en, /(（当前 `)\d+\.\d+\.\d+(`）)/, `$1${v}$2`, "SECURITY.md Chinese version");
    },
  },
  {
    path: "README.md",
    update: (src, v) =>
      replaceExactlyOnce(src, /(Current release:\s*\*\*)\d+\.\d+\.\d+(\*\*)/, `$1${v}$2`, "README.md current release"),
  },
  {
    path: "README.zh.md",
    update: (src, v) =>
      replaceExactlyOnce(src, /(当前版本\s*\*\*)\d+\.\d+\.\d+(\*\*)/, `$1${v}$2`, "README.zh.md current release"),
  },
];

export function prependChangelogSkeleton(entries, version, publishedAtIso = new Date().toISOString().replace(/\.\d{3}Z$/, "Z")) {
  const v = validateVersion(version);
  if (!Array.isArray(entries)) throw new Error("changelog.json must be an array");
  if (entries.some((entry) => entry && entry.version === v)) {
    return { entries, added: false };
  }
  const skeleton = {
    id: v,
    version: v,
    publishedAt: publishedAtIso,
    title: {
      zh: `Colophon ${v}：TODO 填写中文标题`,
      en: `Colophon ${v}: TODO add English title`,
    },
    highlights: {
      zh: ["TODO 填写中文更新摘要。"],
      en: ["TODO add English release summary."],
    },
  };
  return { entries: [skeleton, ...entries], added: true };
}

/**
 * Deterministically render bilingual GitHub Release Notes from `web/public/changelog.json`.
 */
export function renderReleaseNotes(entries, version, { repo = "GakkiLov3/colophon" } = {}) {
  const v = validateVersion(version);
  if (!Array.isArray(entries)) throw new Error("changelog.json must be an array");
  const entry = entries.find((item) => item && item.version === v);
  if (!entry) {
    throw new Error(`Version ${v} not found in web/public/changelog.json`);
  }
  const titleZh = entry.title?.zh?.trim();
  const titleEn = entry.title?.en?.trim();
  const zhItems = Array.isArray(entry.highlights?.zh) ? entry.highlights.zh.filter((s) => typeof s === "string" && s.trim()) : [];
  const enItems = Array.isArray(entry.highlights?.en) ? entry.highlights.en.filter((s) => typeof s === "string" && s.trim()) : [];
  if (!titleZh || !titleEn || zhItems.length === 0 || enItems.length === 0) {
    throw new Error(`Changelog entry for ${v} must include non-empty bilingual title and highlights`);
  }
  if ([titleZh, titleEn, ...zhItems, ...enItems].some((text) => /\bTODO\b/.test(text))) {
    throw new Error(`Changelog entry for ${v} still contains placeholder TODO text`);
  }

  return [
    `## ${titleZh}`,
    "",
    ...zhItems.map((item) => `- ${item}`),
    "",
    `## ${titleEn}`,
    "",
    ...enItems.map((item) => `- ${item}`),
    "",
    "---",
    "",
    "### Desktop Preview / 桌面端安装包说明",
    "",
    "- 跨平台桌面预览安装包（Tauri v2，macOS Universal / Windows x64 / Linux x64）当前**未签名 / 未公证**，首次打开时 macOS Gatekeeper 或 Windows SmartScreen 会弹出安全提示。",
    "- 下载后可通过 `SHA256SUMS.txt` 校验完整性，或通过 GitHub 构建来源证明验证：",
    "",
    "```bash",
    `gh attestation verify <installer-file> -R ${repo}`,
    "```",
    "",
  ].join("\n");
}
