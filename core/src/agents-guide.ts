import { manifestNotesDir, notesEnabled } from "./content";
import type { Change, Site, SiteManifest } from "./types";

/** 仓库内由 Colophon 维护的 Agent 指南文件名。 */
export const AGENTS_GUIDE_PATH = "AGENTS.md";
export const AGENTS_GUIDE_START = "<!-- colophon:agents-guide:start -->";
export const AGENTS_GUIDE_END = "<!-- colophon:agents-guide:end -->";

function clean(path: string): string {
  return path.replace(/^\/+|\/+$/g, "");
}

function fieldList(input: unknown, fallback: string): string {
  return Array.isArray(input) && input.length > 0 && input.every((item) => typeof item === "string")
    ? input.join("、")
    : fallback;
}

/** 生成受管理的 Agent 指南块；内容由当前主题 manifest 决定。 */
export function renderAgentsGuide(
  site: Pick<Site, "owner" | "repo" | "url"> & { manifest: SiteManifest },
): string {
  const { manifest } = site;
  const posts = clean(manifest.content.posts);
  const projects = clean(manifest.content.projects);
  const profile = clean(manifest.content.profile);
  const notesDir = notesEnabled(manifest) ? manifestNotesDir(manifest) : null;
  const themeName = [manifest.id, manifest.name].filter(Boolean).join(" / ");
  const postFields = fieldList(manifest.postFields, "title、published、description、tags、cover");
  const projectFields = fieldList(
    manifest.projectFields,
    "title、cover、link、description、order（可选 start、end）",
  );
  const notesLine = notesDir
    ? `- 小笺：\`${notesDir}/*.md\` — 只有 frontmatter \`date\`（YYYY-MM-DD，真实日期）和 Markdown 正文；**不支持 tags**。`
    : "- 小笺：当前主题未提供 notes 能力，不要写入小笺。";
  const lines = [
    AGENTS_GUIDE_START,
    "# Colophon 站点 — Agent 指南",
    "",
    "这是用户自己的 Colophon 个人网站。GitHub 仓库是唯一事实来源，内容都存在 Markdown / JSON 中，由 GitHub Actions 构建并部署到 GitHub Pages。",
    "",
    "## 站点信息",
    "",
    `- 仓库：\`${site.owner}/${site.repo}\``,
    `- 公开地址：${site.url}`,
    `- 当前主题：${themeName || "未命名"}`,
    "- 主题契约：仓库根 `.site.json`（只读；不要在这里修改主题文件或工作流）",
    "",
    "## 内容位置（相对仓库根目录）",
    "",
    `- 文章：\`${posts}/*.md\` — frontmatter：${postFields}；正文为 Markdown。slug 只用英文小写、数字和连字符。`,
    `- 作品：\`${projects}/*.md\` — frontmatter：${projectFields}；正文为 Markdown。`,
    "- 单篇多语言：文章 / 作品 frontmatter 可写主语言 `lang`（如 `zh_CN`、`en`）；译文保存为同级 `<slug>.<locale>.md`，frontmatter 含 `translationOf: <slug>`、`lang: <locale>`、译文的 `title` / `description`，正文为译文 Markdown；封面、标签、日期、链接、时段等共享字段从主条目读取。删除主条目要同时删除其译文；列表和归档只列主条目。",
    notesLine,
    `- 个人资料：\`${profile}\` — JSON：name、tagline、avatar、bio、email、social[{name,url}]。`,
    "- 关于页：`src/content/spec/about.md` 为主语言 Markdown 正文；同级 `about.<locale>.md` 为译文（frontmatter 含 `lang: <locale>` 与 `translationOf: about`，正文为译文 Markdown）。主题按展示语言选择译文，缺失时回退主语言 `about.md`；两者都缺失时回退 profile.bio / tagline。",
    "- 站点设置：`src/data/site.json` — 站点语言、主题选项、identity、menu 等。",
    "",
    "## 怎么做",
    "",
    "- 有 Colophon MCP 时优先用它：`get_site` 读取（可按 kind / kinds / kind+slug 过滤，或用 query 全文搜索）；`upsert_post` / `upsert_project` / `upsert_note` / `upload_image` / `update_profile` / `update_options` 只暂存改动；`preview_changes` 查看字段前后值、将写入的完整内容与计划上传路径（不返回 base64）；`validate` 校验；把预览给用户确认后，再调用 `publish` 提交（一次 commit）；`delete_content` 先用 `get_site` 展示目标，取得用户明确确认后传入 `confirm=true` 暂存删除，再用 `preview_changes` 展示将删除的字段；`get_status` 查看构建；`discard_changes` 放弃暂存。`rename_tag` / `delete_tag`（删除需先确认再传 `confirm=true`）只跨文章暂存标签修改，仍需 `preview_changes` / `validate` / 用户确认 / `publish`；作品与小笺没有 core 标签。",
    "- 没有 MCP 时可以直接编辑上述内容文件并一次提交；不要逐文件提交触发多次构建。",
    "- 修改前先读现有内容：更新文章 / 作品 / 小笺 / 资料时保留用户已有字段、未知的 frontmatter 扩展字段和无关文件。",
    "- 作品时间段 `start` / `end` 用 `YYYY-MM`，进行中的项目用 `end: present`；不确定就留空。",
    "- 小笺只接受 `date`（真实 `YYYY-MM-DD`）和 Markdown 正文，没有 tags / 标题 / 摘要 / 描述 / 封面；向 `upsert_note` 传这些字段会被拒绝，主题未启用 notes 能力时不要写小笺。",
    "- 图片只通过 `upload_image` 传 `name` + `base64`（png / jpg / gif / webp / avif，≤5MB，不支持 SVG）；校验魔数、重名自动 `-2/-3`，最终随 `publish(confirm=true)` 一次提交。不要读取任意本地路径或代抓远程 URL。",
    "- 换主题用 `set_theme`：先向用户展示目标主题与保留内容承诺并取得明确确认，传 `confirm=true`；要求没有暂存改动、使用 fresh HEAD / `expectedParentSha`，仓库有新提交时冲突不覆盖，不能直接编辑主题源码。",
    "- 不修改 `.site.json`、`src/_colophon/**`、主题代码、`THIRD_PARTY_NOTICES.md`（随主题同步的许可与上游声明）和 `.github/workflows/**`；换主题、改站点设置走 Colophon 工作台或 MCP。历史回退（`rollback` / `rollbackTo`）和删除整站不在 MCP 开放，继续只在浏览器工作台。",
    "- 新建文章需要 title、published（真实日期 YYYY-MM-DD）和正文；slug 缺省时可生成 `post-YYYYMMDD-xxxx`。",
    "- 封面、头像、链接允许 `https://` / `http://` 或以 `/` 开头的站内路径；拒绝 `javascript:`、`data:`、`//`。微信社交条目的 url 是微信号纯文本。",
    "- 不要把 token、API key、密码、手机号、住址等敏感信息写进仓库（公开仓库会保留历史）。",
    "- 不 force push、不 reset --hard、不改写历史。发布前让用户确认内容。",
    "",
    "## 常见报错",
    "",
    "- `日期必须是 YYYY-MM-DD`：填真实存在的日历日期，不要填 `2026-02-30`。",
    "- `slug` 不合法：改成英文小写、数字、连字符（例如 `my-project`）。",
    "- 标签为空或过长：去掉空标签，每篇建议不超过 10 个；小笺不支持标签。",
    "- 封面 / 链接不安全：换成 http(s) 或 `/...` 站内路径。",
    AGENTS_GUIDE_END,
  ];
  return lines.join("\n");
}

/**
 * 把指南放进 AGENTS.md：
 * - 已有自定义内容时只维护标记块，保留标记外的内容；
 * - 没有标记时追加到末尾；
 * - 标记不完整或不唯一时原样返回，绝不损坏用户文件。
 */
export function mergeAgentsGuide(existing: string | null, block: string): string {
  if (existing === null || existing.trim() === "") return `${block}\n`;
  const starts = existing.split(AGENTS_GUIDE_START).length - 1;
  const ends = existing.split(AGENTS_GUIDE_END).length - 1;
  if (starts === 0 && ends === 0) {
    return `${existing.replace(/\s+$/, "")}\n\n${block}\n`;
  }
  const start = existing.indexOf(AGENTS_GUIDE_START);
  const end = existing.indexOf(AGENTS_GUIDE_END);
  if (starts !== 1 || ends !== 1 || start < 0 || end < start) return existing;
  const before = existing.slice(0, start);
  const after = existing.slice(end + AGENTS_GUIDE_END.length);
  const merged = `${before}${block}${after}`;
  return merged.endsWith("\n") ? merged : `${merged}\n`;
}

/** 计算 AGENTS.md 需要的改动；已经很新时返回 null。 */
export function agentsGuideChange(
  site: Pick<Site, "owner" | "repo" | "url"> & { manifest: SiteManifest },
  existing: string | null,
): Change | null {
  const merged = mergeAgentsGuide(existing, renderAgentsGuide(site));
  if (existing !== null && merged === existing) return null;
  return { path: AGENTS_GUIDE_PATH, content: merged };
}
