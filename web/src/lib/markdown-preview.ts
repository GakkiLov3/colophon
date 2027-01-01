import {
  escapeHtml,
  extractGithubAlert,
  highlightCode,
  isAllowedIframeUrl,
  parseAdmonitionDirective,
  parseDirectiveAttributes,
  renderAdmonitionHtml,
  renderLeafDirectiveHtml,
} from "@colophon/core";
import type { MarkedExtension, Token, Tokens } from "marked";

export interface PreviewLabels {
  /** 复制按钮可见文字 */
  copy?: string;
  /** 复制按钮 aria-label */
  copyAria?: string;
}

interface PreviewToken extends Tokens.Generic {
  kind?: string;
  title?: string;
  name?: string;
  attrs?: Record<string, string>;
  tokens?: Token[];
}

/**
 * 从段落的行内 token 开头剥掉 GitHub alert 标记（[!NOTE] 及其后的空白/换行）。
 * 只处理纯文本 token；标记本身必然是段首纯文本。
 */
function stripAlertPrefix(blockTokens: Token[] | undefined, count: number): void {
  if (!blockTokens || blockTokens.length === 0) return;
  const first = blockTokens[0];
  if (!first || first.type !== "paragraph") return;
  const paragraph = first as Tokens.Paragraph;
  let remaining = count;
  const inline = paragraph.tokens;
  if (Array.isArray(inline) && inline.length > 0) {
    while (remaining > 0 && inline.length > 0) {
      const head = inline[0] as Tokens.Generic;
      if (head.type !== "text") break;
      const value = String(head.text ?? "");
      if (value.length <= remaining) {
        remaining -= value.length;
        inline.shift();
      } else {
        head.text = value.slice(remaining);
        if (typeof head.raw === "string") head.raw = head.raw.slice(remaining);
        remaining = 0;
      }
    }
    if (inline.length === 0) {
      blockTokens.shift();
    } else {
      paragraph.text = String(paragraph.text ?? "").slice(count).trimStart();
    }
  } else {
    const rest = String(paragraph.text ?? "").slice(count).trimStart();
    if (rest === "") {
      blockTokens.shift();
    } else {
      paragraph.text = rest;
      paragraph.raw = rest;
    }
  }
}

function buildPreviewExtension(labels: PreviewLabels): MarkedExtension {
  const copyLabel = labels.copy ?? "Copy";
  const copyAria = labels.copyAria ?? "Copy code";
  return {
    extensions: [
      {
        name: "colophonAdmonition",
        level: "block",
        start(src: string) {
          const match = src.match(/^:::(?:note|tip|important|warning|caution)(?![A-Za-z0-9_-])/im);
          return match?.index;
        },
        tokenizer(src: string) {
          const parsed = parseAdmonitionDirective(src);
          if (!parsed) return undefined;
          return {
            type: "colophonAdmonition",
            raw: parsed.raw,
            kind: parsed.type,
            title: parsed.title,
            tokens: this.lexer.blockTokens(parsed.body),
          };
        },
        renderer(token: Tokens.Generic) {
          const item = token as PreviewToken;
          const inner = this.parser.parse((item.tokens ?? []) as Token[]);
          return renderAdmonitionHtml(String(item.kind ?? "note"), String(item.title ?? ""), inner);
        },
      },
      {
        name: "colophonLeafBlock",
        level: "block",
        start(src: string) {
          const match = src.match(/^::(?:github|video)\{/m);
          return match?.index;
        },
        tokenizer(src: string) {
          const match = src.match(/^::(github|video)\{([^}\r\n]*)\}[ \t]*(?:\r?\n|$)/);
          if (!match) return undefined;
          return {
            type: "colophonLeafBlock",
            raw: match[0],
            name: match[1]!.toLowerCase(),
            attrs: parseDirectiveAttributes(match[2] ?? ""),
          };
        },
        renderer(token: Tokens.Generic) {
          const item = token as PreviewToken;
          return renderLeafDirectiveHtml(String(item.name ?? ""), item.attrs ?? {});
        },
      },
      {
        name: "colophonLeafInline",
        level: "inline",
        start(src: string) {
          const index = src.search(/::(?:github|video)\{/);
          return index < 0 ? undefined : index;
        },
        tokenizer(src: string) {
          const match = src.match(/^::(github|video)\{([^}\r\n]*)\}/);
          if (!match) return undefined;
          return {
            type: "colophonLeafInline",
            raw: match[0],
            name: match[1]!.toLowerCase(),
            attrs: parseDirectiveAttributes(match[2] ?? ""),
          };
        },
        renderer(token: Tokens.Generic) {
          const item = token as PreviewToken;
          return renderLeafDirectiveHtml(String(item.name ?? ""), item.attrs ?? {});
        },
      },
      {
        name: "colophonSpoiler",
        level: "inline",
        start(src: string) {
          const index = src.indexOf(":spoiler[");
          return index < 0 ? undefined : index;
        },
        tokenizer(src: string) {
          const match = src.match(/^:spoiler\[([^\]\n]+)\]/);
          if (!match) return undefined;
          const content = match[1] ?? "";
          return {
            type: "colophonSpoiler",
            raw: match[0],
            tokens: this.lexer.inlineTokens(content),
          };
        },
        renderer(token: Tokens.Generic) {
          const item = token as PreviewToken;
          return `<span class="colophon-spoiler" tabindex="0">${this.parser.parseInline((item.tokens ?? []) as Token[])}</span>`;
        },
      },
    ],
    renderer: {
      code(token: Tokens.Code) {
        const rawLang = String(token.lang ?? "").trim().split(/\s+/)[0] ?? "";
        const lang = rawLang.toLowerCase();
        const label = escapeHtml(lang || "text");
        const highlighted = highlightCode(token.text ?? "", rawLang);
        return [
          `<div class="md-code" data-lang="${label}">`,
          `<div class="md-code-head"><span class="md-code-lang">${label}</span>`,
          `<button type="button" class="md-code-copy" data-copy-code aria-label="${escapeHtml(copyAria)}">${escapeHtml(copyLabel)}</button></div>`,
          `<pre><code class="language-${label}">${highlighted}</code></pre>`,
          `</div>\n`,
        ].join("");
      },
      blockquote(token: Tokens.Blockquote) {
        const first = token.tokens?.[0];
        if (first && first.type === "paragraph") {
          const alert = extractGithubAlert(String(first.text ?? ""));
          if (alert) {
            stripAlertPrefix(token.tokens, alert.markerLength);
            return renderAdmonitionHtml(alert.type, "", this.parser.parse(token.tokens ?? []));
          }
        }
        return `<blockquote>${this.parser.parse(token.tokens ?? [])}</blockquote>\n`;
      },
      // 段中出现的 ::github / ::video 不能在 <p> / <a> 里嵌套块级元素：
      // 把段落按指令拆开，让指令作为独立的块级兄弟节点输出。
      paragraph(token: Tokens.Paragraph) {
        const tokens = token.tokens ?? [];
        if (!tokens.some((item) => item.type === "colophonLeafInline")) {
          return `<p>${this.parser.parseInline(tokens)}</p>\n`;
        }
        let out = "";
        let buffer: Token[] = [];
        const flush = () => {
          if (buffer.length === 0) return;
          const html = this.parser.parseInline(buffer);
          if (html.trim() !== "") out += `<p>${html}</p>\n`;
          buffer = [];
        };
        for (const item of tokens) {
          if (item.type === "colophonLeafInline") {
            flush();
            const leaf = item as PreviewToken;
            out += renderLeafDirectiveHtml(String(leaf.name ?? ""), leaf.attrs ?? {});
          } else {
            buffer.push(item);
          }
        }
        flush();
        return out;
      },
    },
  };
}

let iframeHookInstalled = false;

function installIframeHook(DOMPurify: typeof import("dompurify")["default"]): void {
  if (iframeHookInstalled) return;
  iframeHookInstalled = true;
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if (node.tagName === "A" && node.getAttribute("target") === "_blank") {
      node.setAttribute("rel", "noopener noreferrer");
      return;
    }
    if (node.tagName !== "IFRAME") return;
    node.removeAttribute("srcdoc");
    const src = node.getAttribute("src") ?? "";
    if (!isAllowedIframeUrl(src)) {
      node.remove();
      return;
    }
    node.setAttribute("loading", "lazy");
    node.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  });
}

/** 阅读预览：marked + KaTeX + 通用 Markdown 扩展，最后由 DOMPurify 清洗（iframe 只放行白名单域名） */
export async function renderPreviewHtml(markdown: string, labels: PreviewLabels = {}): Promise<string> {
  const [{ Marked }, dompurify, katex] = await Promise.all([
    import("marked"),
    import("dompurify"),
    import("marked-katex-extension"),
  ]);
  await import("katex/dist/katex.min.css");
  const DOMPurify = dompurify.default;
  const instance = new Marked();
  instance.use(katex.default({ throwOnError: false, output: "html" }));
  instance.use(buildPreviewExtension(labels));
  const raw = await instance.parse(markdown);
  installIframeHook(DOMPurify);
  return DOMPurify.sanitize(raw, {
    ADD_TAGS: ["iframe"],
    ADD_ATTR: ["allowfullscreen", "allow", "loading", "referrerpolicy", "frameborder", "target", "tabindex"],
  });
}
