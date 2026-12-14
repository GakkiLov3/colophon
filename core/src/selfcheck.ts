import type { SiteState } from "./types";

/** 发布前自检的提示项：只提示、不阻塞，target/field 用于一键跳去修改。 */
export type PrePublishCode = "title" | "description" | "image_alt" | "share_image";

export interface PrePublishWarning {
  code: PrePublishCode;
  /** 路由目标：posts/<slug>、projects/<slug> 或 site */
  target: string;
  /** 表单字段 id */
  field: string;
  /** 额外信息（例如第一张缺 alt 的图片地址，或描述字数） */
  detail?: string;
  /** 同一篇内容里空 alt 图片数量 */
  count?: number;
}

const MD_IMAGE =
  /!\[((?:\\.|[^\]\\])*)\]\(\s*(<[^>\n]*>|[^)\s]+)(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g;
const HTML_IMG = /<img\b[^>]*>/gi;
const HTML_ALT = /\balt\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i;

/** 去掉围栏代码块和行内代码，避免文档示例里的图片触发误报；保留换行分隔 */
function stripCodeRegions(markdown: string): string {
  const lines = markdown.split(/\r?\n/);
  const kept: string[] = [];
  let fence: { char: "`" | "~"; length: number } | null = null;
  for (const line of lines) {
    if (fence) {
      const close = line.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/);
      if (close && close[1]![0] === fence.char && close[1]!.length >= fence.length) {
        fence = null;
      }
      kept.push("");
      continue;
    }
    const open = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (open && (open[1]![0] === "~" || !(open[2] ?? "").includes("`"))) {
      fence = { char: open[1]![0] as "`" | "~", length: open[1]!.length };
      kept.push("");
      continue;
    }
    kept.push(line);
  }
  return stripInlineCode(kept.join("\n"));
}

/** 把 `code` / ``code`` 等行内代码替换成空白，保留换行 */
function stripInlineCode(text: string): string {
  let out = "";
  let index = 0;
  while (index < text.length) {
    const char = text[index]!;
    if (char !== "`") {
      out += char;
      index += 1;
      continue;
    }
    let run = 1;
    while (text[index + run] === "`") run += 1;
    let search = index + run;
    let close = -1;
    while (search < text.length) {
      const found = text.indexOf("`", search);
      if (found === -1) break;
      let closeRun = 1;
      while (text[found + closeRun] === "`") closeRun += 1;
      if (closeRun === run) {
        close = found;
        break;
      }
      search = found + closeRun;
    }
    if (close === -1) {
      out += text.slice(index, index + run);
      index += run;
      continue;
    }
    const end = close + run;
    out += text.slice(index, end).replace(/[^\n]/g, " ");
    index = end;
  }
  return out;
}

function imageDestination(raw: string): string {
  return raw.startsWith("<") && raw.endsWith(">") ? raw.slice(1, -1) : raw;
}

/** 找出正文里 alt 为空的图片（Markdown 与 HTML <img> 都检查，忽略代码块 / 行内代码） */
export function findImagesMissingAlt(body: string): string[] {
  const text = stripCodeRegions(String(body ?? ""));
  const missing: string[] = [];
  for (const match of text.matchAll(MD_IMAGE)) {
    if ((match[1] ?? "").trim() === "") missing.push(imageDestination(match[2] ?? ""));
  }
  for (const match of text.matchAll(HTML_IMG)) {
    const tag = match[0];
    const alt = HTML_ALT.exec(tag);
    const value = alt ? (alt[1] ?? alt[2] ?? alt[3] ?? "") : "";
    if (!alt || value.trim() === "") missing.push(tag);
  }
  return missing;
}

function checkContent(
  target: string,
  item: { title: string; description: string; cover: string; body: string },
  shareImage: string,
  warnings: PrePublishWarning[],
): void {
  if (!item.title.trim()) {
    warnings.push({ code: "title", target, field: "title" });
  }
  if (item.description.length > 200) {
    warnings.push({
      code: "description",
      target,
      field: "desc",
      detail: String(item.description.length),
    });
  }
  const missingAlt = findImagesMissingAlt(item.body);
  if (missingAlt.length > 0) {
    warnings.push({
      code: "image_alt",
      target,
      field: "body",
      detail: missingAlt[0] ?? "",
      count: missingAlt.length,
    });
  }
  if (!item.cover.trim() && !shareImage) {
    warnings.push({ code: "share_image", target, field: "cover" });
  }
}

export function prePublishWarnings(state: SiteState): PrePublishWarning[] {
  const warnings: PrePublishWarning[] = [];
  const shareImage = typeof state.options?.shareImage === "string" ? state.options.shareImage.trim() : "";

  for (const post of state.posts) {
    checkContent(`posts/${post.slug || "new"}`, post, shareImage, warnings);
  }
  for (const project of state.projects) {
    checkContent(`projects/${project.slug || "new"}`, project, shareImage, warnings);
  }

  if (state.posts.length === 0 && state.projects.length === 0 && !shareImage) {
    warnings.push({ code: "share_image", target: "site", field: "site-share-image" });
  }

  return warnings;
}
