/**
 * 工作台阅读预览的纯辅助逻辑：不碰 DOM，也不依赖 marked。
 * 主题的共享实现（colophon-themes/_shared/markdown.ts）与本文件保持同一套语义：
 * - ::video{src="..."} → 白名单播放器或降级链接
 * - ::github{repo="..."} → 仓库卡片
 * - :::note/tip/important/warning/caution → Admonition
 * - > [!NOTE] 等 GitHub alerts
 * - :spoiler[...] → 剧透
 */

export const ADMONITION_TYPES = ["note", "tip", "important", "warning", "caution"] as const;
export type AdmonitionType = (typeof ADMONITION_TYPES)[number];
const ADMONITION_SET: ReadonlySet<string> = new Set(ADMONITION_TYPES);

const IFRAME_HOSTS = new Set(["youtube.com", "youtube-nocookie.com", "bilibili.com", "player.bilibili.com"]);

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isSafeHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(String(value ?? "").trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export interface ResolvedVideo {
  provider: "youtube" | "bilibili";
  embedUrl: string;
}

/** 解析 YouTube / Bilibili 视频地址为白名单嵌入地址；不认识或不安全的返回 null */
export function resolveVideo(src: string): ResolvedVideo | null {
  const raw = String(src ?? "").trim();
  if (!raw || !isSafeHttpUrl(raw)) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "youtu.be" || host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    let id = "";
    if (host === "youtu.be") id = url.pathname.replace(/^\/+/, "").split("/")[0] ?? "";
    else if (url.pathname.startsWith("/watch")) id = url.searchParams.get("v") ?? "";
    else if (url.pathname.startsWith("/shorts/")) id = url.pathname.split("/")[2] ?? "";
    else if (url.pathname.startsWith("/embed/")) id = url.pathname.split("/")[2] ?? "";
    else if (url.pathname.startsWith("/live/")) id = url.pathname.split("/")[2] ?? "";
    id = id.replace(/[^\w-]/g, "");
    if (id.length >= 6) {
      return { provider: "youtube", embedUrl: `https://www.youtube-nocookie.com/embed/${id}` };
    }
    return null;
  }
  if (host === "bilibili.com" || host === "m.bilibili.com" || host === "player.bilibili.com") {
    if (host === "player.bilibili.com") {
      const bvid = (url.searchParams.get("bvid") ?? "").replace(/[^\w]/g, "");
      const aid = (url.searchParams.get("aid") ?? "").replace(/[^\d]/g, "");
      if (bvid) return { provider: "bilibili", embedUrl: `https://player.bilibili.com/player.html?bvid=${bvid}&page=1` };
      if (aid) return { provider: "bilibili", embedUrl: `https://player.bilibili.com/player.html?aid=${aid}&page=1` };
      return null;
    }
    const match = url.pathname.match(/\/video\/(BV[\w]+|av\d+)/i);
    if (!match) return null;
    const id = match[1]!;
    if (/^bv/i.test(id)) {
      return { provider: "bilibili", embedUrl: `https://player.bilibili.com/player.html?bvid=${id}&page=1` };
    }
    const aid = id.replace(/^av/i, "");
    return { provider: "bilibili", embedUrl: `https://player.bilibili.com/player.html?aid=${aid}&page=1` };
  }
  return null;
}

/** 原始 <iframe> 的 host 白名单：youtube.com / youtube-nocookie.com / bilibili.com / player.bilibili.com（含 www./m. 前缀） */
export function isAllowedIframeHost(hostname: string): boolean {
  let host = String(hostname ?? "").trim().toLowerCase().replace(/\.$/, "");
  if (host.startsWith("www.")) host = host.slice(4);
  if (host.startsWith("m.")) host = host.slice(2);
  return IFRAME_HOSTS.has(host);
}

export function isAllowedIframeUrl(src: string): boolean {
  const raw = String(src ?? "").trim();
  if (!raw || !isSafeHttpUrl(raw)) return false;
  try {
    const url = new URL(raw);
    return isAllowedIframeHost(url.hostname);
  } catch {
    return false;
  }
}

export function parseDirectiveAttributes(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([\w-]+)\s*=\s*(?:"([^"]*)"|“([^”]*)”|'([^']*)'|([^\s}]+))/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(String(source ?? "")))) {
    attrs[match[1]!] = match[2] ?? match[3] ?? match[4] ?? match[5] ?? "";
  }
  return attrs;
}

export interface ParsedDirective {
  name: string;
  attrs: Record<string, string>;
}

export function parseLeafDirective(source: string): ParsedDirective | null {
  const trimmed = String(source ?? "").trim();
  const match = trimmed.match(/^::([A-Za-z][\w-]*)\{([\s\S]*)\}$/);
  if (!match) return null;
  return { name: match[1]!.toLowerCase(), attrs: parseDirectiveAttributes(match[2] ?? "") };
}

export function parseGithubRepo(input: string): string | null {
  let repo = String(input ?? "").trim();
  repo = repo.replace(/^https?:\/\/github\.com\//i, "").replace(/\/+$/, "");
  return /^[\w.-]+\/[\w.-]+$/.test(repo) ? repo : null;
}

export function renderVideoHtml(src: string): string {
  const raw = String(src ?? "").trim();
  const resolved = resolveVideo(raw);
  if (!resolved) {
    if (isSafeHttpUrl(raw)) {
      return `<a class="colophon-video-fallback" href="${escapeHtml(raw)}" target="_blank" rel="noopener noreferrer">${escapeHtml(raw)}</a>`;
    }
    return `<span class="colophon-video-fallback">${escapeHtml(raw || "Invalid video URL")}</span>`;
  }
  return [
    `<div class="colophon-video" data-video-provider="${resolved.provider}">`,
    `<iframe src="${escapeHtml(resolved.embedUrl)}" title="Embedded video" loading="lazy"`,
    ` allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"`,
    ` allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`,
    `</div>`,
  ].join("");
}

export function renderGithubCardHtml(repoInput: string): string {
  const repo = parseGithubRepo(repoInput);
  if (!repo) {
    return `<span class="colophon-github-card-invalid">${escapeHtml(String(repoInput ?? ""))}</span>`;
  }
  const href = `https://github.com/${repo}`;
  return [
    `<a class="colophon-github-card" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" data-repo="${escapeHtml(repo)}">`,
    `<div class="cg-titlebar"><span class="cg-repo"><span class="cg-avatar"></span>${escapeHtml(repo)}</span>`,
    `<span class="cg-arrow">↗</span></div>`,
    `<div class="cg-description">${escapeHtml(href)}</div>`,
    `</a>`,
  ].join("");
}

export function renderLeafDirectiveHtml(name: string, attrs: Record<string, string>): string {
  const kind = String(name ?? "").toLowerCase();
  if (kind === "github") return renderGithubCardHtml(attrs.repo ?? attrs.user ?? "");
  if (kind === "video") return renderVideoHtml(attrs.src ?? attrs.url ?? "");
  return `<span>${escapeHtml(`::${kind}{...}`)}</span>`;
}

export const videoHtml = renderVideoHtml;
export const githubCardHtml = renderGithubCardHtml;

export interface ParsedAdmonition {
  type: AdmonitionType;
  title: string;
  body: string;
  raw: string;
}

const ADMONITION_OPEN = /^:::(note|tip|important|warning|caution)(?![A-Za-z0-9_-])([^\r\n]*)(?:\r?\n|$)/i;
const ADMONITION_NEXT_OPEN = /^:::(note|tip|important|warning|caution)(?![A-Za-z0-9_-])/i;

/** 从文本开头解析 :::type 容器指令；没有闭合的 ::: 时返回 null，按普通段落处理 */
export function parseAdmonitionDirective(source: string): ParsedAdmonition | null {
  const text = String(source ?? "");
  const head = text.match(ADMONITION_OPEN);
  if (!head) return null;
  const type = head[1]!.toLowerCase() as AdmonitionType;
  let title = (head[2] ?? "").trim();
  if (title.startsWith("[") && title.endsWith("]")) title = title.slice(1, -1).trim();

  let cursor = head[0].length;
  const bodyStart = cursor;
  let bodyEnd = -1;
  let rawEnd = -1;
  let depth = 1;
  // 围栏代码块里的 ::: 不算 Admonition 的开闭标记（``` 或 ~~~）
  let fence: { char: string; length: number } | null = null;
  while (cursor <= text.length) {
    if (cursor >= text.length) break;
    const newline = text.indexOf("\n", cursor);
    const lineEnd = newline === -1 ? text.length : newline;
    const line = text.slice(cursor, lineEnd).replace(/\r$/, "");
    if (fence) {
      const close = line.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/);
      if (close && close[1]![0] === fence.char && close[1]!.length >= fence.length) {
        fence = null;
      }
    } else {
      const open = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
      if (open && (open[1]![0] === "~" || !(open[2] ?? "").includes("`"))) {
        fence = { char: open[1]![0]!, length: open[1]!.length };
      } else if (/^:::[ \t]*$/.test(line)) {
        depth -= 1;
        if (depth === 0) {
          bodyEnd = cursor;
          rawEnd = newline === -1 ? text.length : newline + 1;
          break;
        }
      } else if (ADMONITION_NEXT_OPEN.test(line)) {
        depth += 1;
      }
    }
    if (newline === -1) break;
    cursor = newline + 1;
  }
  if (bodyEnd < 0) return null;

  const body = text.slice(bodyStart, bodyEnd).replace(/\r?\n$/, "");
  return { type, title, body, raw: text.slice(0, rawEnd) };
}

export function renderAdmonitionHtml(type: string, title: string, contentHtml: string): string {
  const rawType = String(type ?? "").toLowerCase();
  const kind = ADMONITION_SET.has(rawType) ? rawType : "note";
  const label = String(title ?? "").trim() || kind.toUpperCase();
  return [
    `<aside class="colophon-admonition" data-admonition-type="${kind}" aria-label="${escapeHtml(label)}">`,
    `<div class="colophon-admonition-title">${escapeHtml(label)}</div>`,
    `<div class="colophon-admonition-content">${contentHtml}</div>`,
    `</aside>`,
  ].join("");
}

export const admonitionHtml = renderAdmonitionHtml;

export interface GithubAlert {
  type: AdmonitionType;
  rest: string;
  /** 原段落开头需要剥掉的字符数（包含 [!NOTE] 与紧随的空格/换行） */
  markerLength: number;
}

export function extractGithubAlert(text: string): GithubAlert | null {
  const raw = String(text ?? "");
  const match = raw.match(/^[ \t]*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:[ \t]+|\r?\n|$)/i);
  if (!match) return null;
  return {
    type: match[1]!.toLowerCase() as AdmonitionType,
    rest: raw.slice(match[0].length),
    markerLength: match[0].length,
  };
}

export interface SpoilerPart {
  kind: "text" | "spoiler";
  value: string;
}

export function splitSpoilers(input: string): SpoilerPart[] {
  const value = String(input ?? "");
  const re = /:spoiler\[([^\]\n]+)\]/g;
  const parts: SpoilerPart[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(value))) {
    if (match.index > last) parts.push({ kind: "text", value: value.slice(last, match.index) });
    parts.push({ kind: "spoiler", value: match[1] ?? "" });
    last = match.index + match[0].length;
  }
  if (last < value.length) parts.push({ kind: "text", value: value.slice(last) });
  return parts;
}

export function renderSpoilerHtml(text: string): string {
  return `<span class="colophon-spoiler" tabindex="0">${escapeHtml(text)}</span>`;
}

export const spoilerHtml = renderSpoilerHtml;

/** 纯文本里的 :spoiler[...] 转成安全 HTML（文本与剧透内容都已转义） */
export function transformSpoilers(input: string, wrap: (inner: string) => string = renderSpoilerHtml): string {
  return splitSpoilers(input)
    .map((part) => (part.kind === "spoiler" ? wrap(part.value) : escapeHtml(part.value)))
    .join("");
}

/* ------------------------------------------------------------------ */
/* 轻量代码高亮：无依赖；每个片段先 escapeHtml 再包 span               */
/* ------------------------------------------------------------------ */

export interface HighlightRule {
  kind: string;
  pattern: string;
}

function tokenize(code: string, rules: HighlightRule[]): string {
  if (!code) return "";
  if (rules.length === 0) return escapeHtml(code);
  const combined = new RegExp(
    rules.map((rule, index) => `(?<g${index}>${rule.pattern})`).join("|"),
    "gm",
  );
  let out = "";
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = combined.exec(code))) {
    if (match.index > last) out += escapeHtml(code.slice(last, match.index));
    const groups = match.groups ?? {};
    let matchedIndex = -1;
    for (let i = 0; i < rules.length; i += 1) {
      if (groups[`g${i}`] !== undefined) {
        matchedIndex = i;
        break;
      }
    }
    if (matchedIndex < 0) {
      out += escapeHtml(match[0]);
    } else {
      out += `<span class="tok-${rules[matchedIndex]!.kind}">${escapeHtml(match[0])}</span>`;
    }
    last = match.index + match[0].length;
    if (match[0].length === 0) combined.lastIndex += 1;
  }
  out += escapeHtml(code.slice(last));
  return out;
}

const JS_TS_RULES: HighlightRule[] = [
  { kind: "comment", pattern: "//[^\\n]*|/\\*[\\s\\S]*?\\*/" },
  { kind: "string", pattern: "`(?:\\\\[\\s\\S]|[^`\\\\])*`|\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*'" },
  {
    kind: "number",
    pattern: "\\b(?:0[xX][\\da-fA-F]+|0[bB][01]+|0[oO][0-7]+|\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)\\b",
  },
  {
    kind: "keyword",
    pattern:
      "\\b(?:abstract|as|async|await|break|case|catch|class|const|continue|debugger|declare|default|delete|do|else|enum|export|extends|finally|for|from|function|get|if|implements|import|in|infer|instanceof|interface|is|keyof|let|namespace|new|of|override|private|protected|public|readonly|return|satisfies|set|static|super|switch|this|throw|try|type|typeof|var|void|while|with|yield)\\b",
  },
  { kind: "literal", pattern: "\\b(?:true|false|null|undefined|NaN|Infinity)\\b" },
  {
    kind: "builtin",
    pattern:
      "\\b(?:Array|Boolean|Date|Error|JSON|Map|Math|Number|Object|Promise|RegExp|Set|String|Symbol|WeakMap|WeakSet|console|document|window|globalThis|parseInt|parseFloat)\\b",
  },
  { kind: "function", pattern: "\\b[A-Za-z_$][\\w$]*(?=\\s*\\()" },
];

const JSON_RULES: HighlightRule[] = [
  { kind: "property", pattern: "\"(?:\\\\.|[^\"\\\\\\n])*\"(?=\\s*:)" },
  { kind: "string", pattern: "\"(?:\\\\.|[^\"\\\\\\n])*\"" },
  { kind: "number", pattern: "-?\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?" },
  { kind: "literal", pattern: "\\b(?:true|false|null)\\b" },
  { kind: "punctuation", pattern: "[{}\\[\\],:]" },
];

const CSS_RULES: HighlightRule[] = [
  { kind: "comment", pattern: "/\\*[\\s\\S]*?\\*/" },
  { kind: "string", pattern: "\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*'" },
  { kind: "keyword", pattern: "@[\\w-]+" },
  { kind: "variable", pattern: "--[\\w-]+" },
  { kind: "property", pattern: "(?<![\\w-])[A-Za-z-]+(?=\\s*:)" },
  {
    kind: "number",
    pattern: "#[0-9a-fA-F]{3,8}\\b|(?<![\\w-])\\d+(?:\\.\\d+)?(?:px|em|rem|%|vh|vw|vmin|vmax|s|ms|deg|fr)?\\b",
  },
  { kind: "function", pattern: "[A-Za-z-]+(?=\\()" },
];

const BASH_RULES: HighlightRule[] = [
  { kind: "comment", pattern: "#[^\\n]*" },
  { kind: "string", pattern: "\"(?:\\\\.|[^\"\\\\])*\"|'[^']*'" },
  { kind: "variable", pattern: "\\$(?:\\{[^}]+\\}|[A-Za-z_][\\w]*|[0-9@#?*!$-])" },
  {
    kind: "keyword",
    pattern:
      "\\b(?:if|then|else|elif|fi|for|while|until|do|done|case|esac|in|function|select|time|return|exit|break|continue|local|export|readonly|declare|source|set|unset|shift|trap|eval|exec|echo|printf|cd|pwd)\\b",
  },
  { kind: "literal", pattern: "\\b(?:true|false)\\b" },
  { kind: "number", pattern: "\\b\\d+\\b" },
  { kind: "attr", pattern: "(?<![\\w-])--?[A-Za-z][\\w-]*" },
];

const PYTHON_RULES: HighlightRule[] = [
  { kind: "comment", pattern: "#[^\\n]*" },
  {
    kind: "string",
    pattern:
      "(?:[rRbBuUfF]{0,2})(?:\"\"\"[\\s\\S]*?\"\"\"|'''[\\s\\S]*?'''|\"(?:\\\\.|[^\"\\\\\\n])*\"|'(?:\\\\.|[^'\\\\\\n])*')",
  },
  {
    kind: "keyword",
    pattern:
      "\\b(?:and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|match|nonlocal|not|or|pass|raise|return|try|while|with|yield)\\b",
  },
  { kind: "literal", pattern: "\\b(?:True|False|None)\\b" },
  {
    kind: "builtin",
    pattern:
      "\\b(?:abs|all|any|bool|dict|enumerate|filter|float|int|isinstance|len|list|map|max|min|open|print|range|repr|set|sorted|str|sum|super|tuple|type|zip|Exception|ValueError|TypeError|KeyError|RuntimeError)\\b",
  },
  { kind: "function", pattern: "@[A-Za-z_][\\w.]*|\\b[A-Za-z_][\\w]*(?=\\s*\\()" },
  {
    kind: "number",
    pattern: "\\b(?:0[xX][\\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\\d[\\d_]*(?:\\.\\d[\\d_]*)?(?:[eE][+-]?\\d+)?)\\b",
  },
];

const HTML_TAG_OPEN = /^(<\/?)([A-Za-z][\w:-]*)/;
const HTML_ATTR_RULES: HighlightRule[] = [
  { kind: "string", pattern: "\"(?:[^\"\\\\]|\\\\.)*\"|'(?:[^'\\\\]|\\\\.)*'" },
  { kind: "attr", pattern: "[A-Za-z_:][\\w:.-]*(?=\\s*=)" },
];

function findHtmlTagEnd(code: string, from: number): number {
  let quote = "";
  for (let i = from; i < code.length; i += 1) {
    const char = code[i]!;
    if (quote) {
      if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === ">") return i;
  }
  return -1;
}

function highlightHtmlTag(tag: string): string {
  const open = tag.match(HTML_TAG_OPEN);
  if (!open) return escapeHtml(tag);
  const rest = tag.slice(open[0].length);
  return [
    escapeHtml(open[1] ?? ""),
    `<span class="tok-tag">${escapeHtml(open[2] ?? "")}</span>`,
    tokenize(rest, HTML_ATTR_RULES),
  ].join("");
}

function highlightHtml(code: string): string {
  let out = "";
  let index = 0;
  while (index < code.length) {
    const lt = code.indexOf("<", index);
    if (lt < 0) {
      out += escapeHtml(code.slice(index));
      break;
    }
    if (lt > index) out += escapeHtml(code.slice(index, lt));
    if (code.startsWith("<!--", lt)) {
      const end = code.indexOf("-->", lt + 4);
      const stop = end < 0 ? code.length : end + 3;
      out += `<span class="tok-comment">${escapeHtml(code.slice(lt, stop))}</span>`;
      index = stop;
      continue;
    }
    const gt = findHtmlTagEnd(code, lt + 1);
    if (gt < 0) {
      out += escapeHtml(code.slice(lt));
      break;
    }
    out += highlightHtmlTag(code.slice(lt, gt + 1));
    index = gt + 1;
  }
  return out;
}

function normalizeLanguage(lang: string | undefined): string {
  const raw = String(lang ?? "")
    .trim()
    .toLowerCase()
    .replace(/^language-/, "");
  const token = raw.split(/[\s{:]/)[0] ?? "";
  const aliases: Record<string, string> = {
    js: "js",
    jsx: "js",
    mjs: "js",
    cjs: "js",
    javascript: "js",
    ts: "js",
    tsx: "js",
    typescript: "js",
    json: "json",
    jsonc: "json",
    html: "html",
    htm: "html",
    xml: "html",
    svg: "html",
    css: "css",
    scss: "css",
    less: "css",
    bash: "bash",
    sh: "bash",
    shell: "bash",
    zsh: "bash",
    python: "python",
    py: "python",
  };
  return aliases[token] ?? "";
}

/** 返回带 tok-* span 的安全 HTML；未知语言只做转义 */
export function highlightCode(code: string, lang?: string): string {
  const text = String(code ?? "");
  switch (normalizeLanguage(lang)) {
    case "js":
      return tokenize(text, JS_TS_RULES);
    case "json":
      return tokenize(text, JSON_RULES);
    case "css":
      return tokenize(text, CSS_RULES);
    case "bash":
      return tokenize(text, BASH_RULES);
    case "python":
      return tokenize(text, PYTHON_RULES);
    case "html":
      return highlightHtml(text);
    default:
      return escapeHtml(text);
  }
}
