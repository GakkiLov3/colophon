import katex from "katex";
import remarkDirective from "remark-directive";
import remarkMath from "remark-math";
import type { MilkdownPlugin } from "@milkdown/kit/ctx";
import { $ctx, $markSchema, $nodeSchema, $prose, $remark } from "@milkdown/kit/utils";
import { Plugin } from "@milkdown/kit/prose/state";
import { addRowAfter, goToNextCell, isInTable } from "@milkdown/kit/prose/tables";
import { isSafeHttpUrl, resolveVideo } from "@colophon/core";
import { colophonEditorRemarkPlugin } from "./remark-directives";
import {
  isExternalHref,
  resolveEditorImageSrc,
  safeImageSrc,
  safeLinkHref,
  serializeImageMarkdownUrl,
  serializeLinkMarkdownUrl,
  type EditorImageContext,
} from "./url-safety";

export { safeImageSrc, safeLinkHref, type EditorImageContext };

export const imageContextCtx = $ctx<EditorImageContext | null, "colophonImageContext">(null, "colophonImageContext");

const ADMONITION_LABELS: Record<string, string> = {
  note: "提示",
  tip: "技巧",
  important: "重要",
  warning: "注意",
  caution: "警告",
};

const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

/* ----------------------------- remark plugins ---------------------------- */

export const remarkDirectivePlugin = $remark("remarkDirective", () => remarkDirective as never);
export const remarkMathPlugin = $remark("remarkMath", () => remarkMath as never);
export const remarkColophonPlugin = $remark("remarkColophon", () => colophonEditorRemarkPlugin as never);

export const colophonRemarkPlugins = [remarkDirectivePlugin, remarkMathPlugin, remarkColophonPlugin].flat() as unknown as MilkdownPlugin[];

/* --------------------------------- marks --------------------------------- */

export const underlineSchema = $markSchema("colophonUnderline", () => ({
  parseDOM: [{ tag: "u" }, { tag: "ins" }],
  toDOM: () => ["u", 0],
  parseMarkdown: {
    match: (node: { type: string }) => node.type === "colophonUnderline",
    runner: (state: any, node: any, markType: any) => {
      state.openMark(markType);
      state.next(node.children);
      state.closeMark(markType);
    },
  },
  toMarkdown: {
    match: (mark: any) => mark.type.name === "colophonUnderline",
    runner: (state: any, mark: any) => {
      state.withMark(mark, "colophonUnderline");
    },
  },
}));

export const highlightSchema = $markSchema("colophonHighlight", () => ({
  parseDOM: [{ tag: "mark" }],
  toDOM: () => ["mark", 0],
  parseMarkdown: {
    match: (node: { type: string }) => node.type === "colophonHighlight",
    runner: (state: any, node: any, markType: any) => {
      state.openMark(markType);
      state.next(node.children);
      state.closeMark(markType);
    },
  },
  toMarkdown: {
    match: (mark: any) => mark.type.name === "colophonHighlight",
    runner: (state: any, mark: any) => {
      state.withMark(mark, "colophonHighlight");
    },
  },
}));

const SAFE_CSS_COLOR =
  /^(?:#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)|hsla?\(\s*\d{1,3}(?:deg)?\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)|[a-z]{3,20})$/i;
const SAFE_CSS_FONT_SIZE =
  /^(?:\d{1,3}(?:\.\d{1,2})?(?:px|rem|em|%)|xx-small|x-small|small|medium|large|x-large|xx-large|smaller|larger)$/i;

export function sanitizeCssColor(value: unknown, fallback = "#c0392b"): string {
  const trimmed = String(value ?? "").trim();
  return SAFE_CSS_COLOR.test(trimmed) ? trimmed : fallback;
}

export function sanitizeCssFontSize(value: unknown, fallback = "20px"): string {
  const trimmed = String(value ?? "").trim();
  return SAFE_CSS_FONT_SIZE.test(trimmed) ? trimmed : fallback;
}

export const colorSchema = $markSchema("colophonColor", () => ({
  attrs: { color: { default: "#c0392b", validate: "string" } },
  parseDOM: [
    {
      tag: "span[data-color]",
      getAttrs: (dom: HTMLElement) => ({ color: sanitizeCssColor(dom.getAttribute("data-color")) }),
    },
    {
      style: "color",
      getAttrs: (value: string) => ({ color: sanitizeCssColor(value) }),
    },
  ],
  toDOM: (mark: any) => ["span", { style: `color:${sanitizeCssColor(mark.attrs.color)}` }, 0],
  parseMarkdown: {
    match: (node: { type: string }) => node.type === "colophonColor",
    runner: (state: any, node: any, markType: any) => {
      state.openMark(markType, { color: sanitizeCssColor(node.color) });
      state.next(node.children);
      state.closeMark(markType);
    },
  },
  toMarkdown: {
    match: (mark: any) => mark.type.name === "colophonColor",
    runner: (state: any, mark: any) => {
      state.withMark(mark, "colophonColor", undefined, { color: sanitizeCssColor(mark.attrs.color) });
    },
  },
}));

export const fontSizeSchema = $markSchema("colophonFontSize", () => ({
  attrs: { size: { default: "20px", validate: "string" } },
  parseDOM: [
    {
      tag: "span[data-font-size]",
      getAttrs: (dom: HTMLElement) => ({ size: sanitizeCssFontSize(dom.getAttribute("data-font-size")) }),
    },
    {
      style: "font-size",
      getAttrs: (value: string) => ({ size: sanitizeCssFontSize(value) }),
    },
  ],
  toDOM: (mark: any) => ["span", { style: `font-size:${sanitizeCssFontSize(mark.attrs.size)}` }, 0],
  parseMarkdown: {
    match: (node: { type: string }) => node.type === "colophonFontSize",
    runner: (state: any, node: any, markType: any) => {
      state.openMark(markType, { size: sanitizeCssFontSize(node.size) });
      state.next(node.children);
      state.closeMark(markType);
    },
  },
  toMarkdown: {
    match: (mark: any) => mark.type.name === "colophonFontSize",
    runner: (state: any, mark: any) => {
      state.withMark(mark, "colophonFontSize", undefined, { size: sanitizeCssFontSize(mark.attrs.size) });
    },
  },
}));

export const spoilerSchema = $markSchema("colophonSpoiler", () => ({
  parseDOM: [{ tag: "span.colophon-spoiler" }],
  toDOM: () => ["span", { class: "colophon-spoiler", tabindex: "0", "data-spoiler": "" }, 0],
  parseMarkdown: {
    match: (node: { type: string }) => node.type === "colophonSpoiler",
    runner: (state: any, node: any, markType: any) => {
      state.openMark(markType);
      state.next(node.children);
      state.closeMark(markType);
    },
  },
  toMarkdown: {
    match: (mark: any) => mark.type.name === "colophonSpoiler",
    runner: (state: any, mark: any) => {
      state.withMark(mark, "colophonSpoiler");
    },
  },
}));

/** Link mark with URL whitelist and safe external target attributes. */
export const safeLinkSchema = $markSchema("link", () => ({
  attrs: {
    href: { validate: "string" },
    title: { default: null, validate: "string|null" },
  },
  inclusive: false,
  parseDOM: [
    {
      tag: "a[href]",
      getAttrs: (dom: HTMLElement) => ({
        href: safeLinkHref(dom.getAttribute("href")),
        title: dom.getAttribute("title"),
      }),
    },
  ],
  toDOM: (mark: any) => {
    const href = safeLinkHref(mark.attrs.href);
    const attrs: Record<string, string> = {};
    if (href) attrs.href = href;
    if (mark.attrs.title) attrs.title = String(mark.attrs.title);
    if (isExternalHref(href)) {
      attrs.target = "_blank";
      attrs.rel = "noopener noreferrer";
    }
    return ["a", attrs, 0];
  },
  parseMarkdown: {
    match: (node: { type: string }) => node.type === "link",
    runner: (state: any, node: any, markType: any) => {
      state.openMark(markType, {
        href: serializeLinkMarkdownUrl(node.url),
        title: node.title ?? null,
      });
      state.next(node.children);
      state.closeMark(markType);
    },
  },
  toMarkdown: {
    match: (mark: any) => mark.type.name === "link",
    runner: (state: any, mark: any) => {
      state.withMark(mark, "link", undefined, {
        title: mark.attrs.title ?? null,
        url: serializeLinkMarkdownUrl(mark.attrs.href),
      });
    },
  },
}));

/* --------------------------------- nodes --------------------------------- */

// Override commonmark's image schema: its DOM parser falls back `title` to
// `alt`, which would pollute Markdown with duplicated titles after inline
// insertion through the markdown-to-slice helper.
export const imageSchema = $nodeSchema("image", (ctx) => ({
  inline: true,
  group: "inline",
  selectable: true,
  draggable: true,
  marks: "",
  atom: true,
  defining: true,
  isolating: true,
  attrs: {
    src: { default: "", validate: "string" },
    alt: { default: "", validate: "string" },
    title: { default: "", validate: "string" },
  },
  parseDOM: [
    {
      tag: "img[src]",
      getAttrs: (dom: HTMLElement) => ({
        src: serializeImageMarkdownUrl(dom.getAttribute("data-markdown-src") || dom.getAttribute("src")),
        alt: dom.getAttribute("alt") || "",
        title: dom.getAttribute("title") || "",
      }),
    },
  ],
  toDOM: (node: any) => {
    const src = serializeImageMarkdownUrl(node.attrs.src);
    const alt = String(node.attrs.alt || "");
    if (!src) {
      const span = document.createElement("span");
      span.className = "wys-image-invalid";
      span.textContent = alt || "图片地址无效";
      span.contentEditable = "false";
      return span;
    }
    const displaySrc = resolveEditorImageSrc(src, ctx.get(imageContextCtx.key));
    const attrs: Record<string, string> = { src: displaySrc, alt };
    if (displaySrc !== src) attrs["data-markdown-src"] = src;
    if (node.attrs.title) attrs.title = String(node.attrs.title);
    return ["img", attrs];
  },
  parseMarkdown: {
    match: ({ type }: { type: string }) => type === "image",
    runner: (state: any, node: any, type: any) => {
      state.addNode(type, {
        src: serializeImageMarkdownUrl(node.url),
        alt: node.alt ?? "",
        title: node.title ?? "",
      });
    },
  },
  toMarkdown: {
    match: (node: any) => node.type.name === "image",
    runner: (state: any, node: any) => {
      state.addNode("image", undefined, undefined, {
        title: node.attrs.title || undefined,
        url: serializeImageMarkdownUrl(node.attrs.src),
        alt: node.attrs.alt || "",
      });
    },
  },
}));

export const admonitionSchema = $nodeSchema("colophonAdmonition", () => ({
  content: "block+",
  group: "block",
  defining: true,
  attrs: {
    kind: { default: "note", validate: "string" },
    title: { default: "", validate: "string" },
  },
  parseDOM: [
    {
      tag: "aside.colophon-admonition",
      getAttrs: (dom: HTMLElement) => ({
        kind: dom.getAttribute("data-admonition-type") || "note",
        title: dom.querySelector(".colophon-admonition-title")?.textContent?.trim() || "",
      }),
    },
  ],
  toDOM: (node: any) => {
    const kind = String(node.attrs.kind || "note");
    const title = String(node.attrs.title || "").trim() || ADMONITION_LABELS[kind] || kind;
    return [
      "aside",
      { class: "colophon-admonition", "data-admonition-type": kind, "data-colophon-admonition": kind },
      ["div", { class: "colophon-admonition-title", contenteditable: "false" }, title],
      ["div", { class: "colophon-admonition-content" }, 0],
    ];
  },
  parseMarkdown: {
    match: (node: { type: string }) => node.type === "colophonAdmonition",
    runner: (state: any, node: any, type: any) => {
      state
        .openNode(type, { kind: node.kind || "note", title: node.title || "" })
        .next(node.children)
        .closeNode();
    },
  },
  toMarkdown: {
    match: (node: any) => node.type.name === "colophonAdmonition",
    runner: (state: any, node: any) => {
      state
        .openNode("colophonAdmonition", undefined, {
          kind: node.attrs.kind,
          title: node.attrs.title || "",
        })
        .next(node.content)
        .closeNode();
    },
  },
}));

export const githubSchema = $nodeSchema("colophonGithub", () => ({
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,
  attrs: { repo: { default: "", validate: "string" } },
  parseDOM: [
    {
      tag: "div[data-colophon-github]",
      getAttrs: (dom: HTMLElement) => ({ repo: dom.getAttribute("data-repo") || "" }),
    },
  ],
  toDOM: (node: any) => {
    const repo = String(node.attrs.repo || "");
    const valid = REPO_RE.test(repo);
    const wrap = document.createElement("div");
    wrap.className = "colophon-github-card colophon-github-card--editor";
    wrap.dataset.colophonGithub = "";
    wrap.dataset.repo = repo;
    wrap.contentEditable = "false";
    if (valid) {
      const anchor = document.createElement("a");
      anchor.href = `https://github.com/${repo}`;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.textContent = repo;
      wrap.appendChild(anchor);
    } else {
      wrap.textContent = repo || "GitHub 仓库";
    }
    return wrap;
  },
  parseMarkdown: {
    match: (node: { type: string }) => node.type === "colophonGithub",
    runner: (state: any, node: any, type: any) => {
      state.addNode(type, { repo: node.repo || "" });
    },
  },
  toMarkdown: {
    match: (node: any) => node.type.name === "colophonGithub",
    runner: (state: any, node: any) => {
      state.addNode("colophonGithub", undefined, undefined, { repo: node.attrs.repo || "" });
    },
  },
}));

export const videoSchema = $nodeSchema("colophonVideo", () => ({
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,
  attrs: { src: { default: "", validate: "string" } },
  parseDOM: [
    {
      tag: "div[data-colophon-video]",
      getAttrs: (dom: HTMLElement) => ({ src: dom.getAttribute("data-src") || "" }),
    },
  ],
  toDOM: (node: any) => {
    const src = String(node.attrs.src || "");
    const wrap = document.createElement("div");
    wrap.className = "colophon-video colophon-video--editor";
    wrap.dataset.colophonVideo = "";
    wrap.dataset.src = src;
    wrap.contentEditable = "false";
    const video = resolveVideo(src);
    if (video) {
      const iframe = document.createElement("iframe");
      iframe.src = video.embedUrl;
      iframe.loading = "lazy";
      iframe.title = `Embedded video (${video.provider})`;
      iframe.setAttribute("allowfullscreen", "");
      iframe.setAttribute(
        "allow",
        "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share",
      );
      iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
      wrap.appendChild(iframe);
    } else {
      const safe = isSafeHttpUrl(src);
      const el = document.createElement(safe ? "a" : "span");
      el.className = "colophon-video-fallback";
      el.textContent = src || "无法识别的视频链接";
      if (safe) {
        el.setAttribute("href", src);
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer");
      }
      wrap.appendChild(el);
    }
    return wrap;
  },
  parseMarkdown: {
    match: (node: { type: string }) => node.type === "colophonVideo",
    runner: (state: any, node: any, type: any) => {
      state.addNode(type, { src: node.src || "" });
    },
  },
  toMarkdown: {
    match: (node: any) => node.type.name === "colophonVideo",
    runner: (state: any, node: any) => {
      state.addNode("colophonVideo", undefined, undefined, { src: node.attrs.src || "" });
    },
  },
}));

export const mathInlineSchema = $nodeSchema("math_inline", () => ({
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  attrs: { value: { default: "", validate: "string" } },
  parseDOM: [
    {
      tag: "span[data-colophon-math='inline']",
      getAttrs: (dom: HTMLElement) => ({ value: dom.getAttribute("data-value") || "" }),
    },
  ],
  toDOM: (node: any) => {
    const span = document.createElement("span");
    span.className = "wys-math-inline";
    span.dataset.colophonMath = "inline";
    span.dataset.value = String(node.attrs.value || "");
    span.contentEditable = "false";
    span.title = "双击编辑公式";
    try {
      katex.render(String(node.attrs.value || ""), span, { throwOnError: false, displayMode: false });
    } catch {
      span.textContent = `$${node.attrs.value}$`;
    }
    return span;
  },
  parseMarkdown: {
    match: (node: { type: string }) => node.type === "inlineMath",
    runner: (state: any, node: any, type: any) => {
      state.addNode(type, { value: String(node.value ?? "") });
    },
  },
  toMarkdown: {
    match: (node: any) => node.type.name === "math_inline",
    runner: (state: any, node: any) => {
      state.addNode("inlineMath", undefined, String(node.attrs.value ?? ""));
    },
  },
}));

export const mathBlockSchema = $nodeSchema("math_block", () => ({
  group: "block",
  atom: true,
  selectable: true,
  attrs: { value: { default: "", validate: "string" } },
  parseDOM: [
    {
      tag: "div[data-colophon-math='block']",
      getAttrs: (dom: HTMLElement) => ({ value: dom.getAttribute("data-value") || "" }),
    },
  ],
  toDOM: (node: any) => {
    const div = document.createElement("div");
    div.className = "wys-math-block";
    div.dataset.colophonMath = "block";
    div.dataset.value = String(node.attrs.value || "");
    div.contentEditable = "false";
    div.title = "双击编辑公式";
    try {
      katex.render(String(node.attrs.value || ""), div, { throwOnError: false, displayMode: true });
    } catch {
      div.textContent = `$$${node.attrs.value}$$`;
    }
    return div;
  },
  parseMarkdown: {
    match: (node: { type: string }) => node.type === "math",
    runner: (state: any, node: any, type: any) => {
      state.addNode(type, { value: String(node.value ?? "") });
    },
  },
  toMarkdown: {
    match: (node: any) => node.type.name === "math_block",
    runner: (state: any, node: any) => {
      state.addNode("math", undefined, String(node.attrs.value ?? ""));
    },
  },
}));

export const tableTabPlugin = $prose(
  () =>
    new Plugin({
      props: {
        handleKeyDown(view, event) {
          if (event.key !== "Tab" || !isInTable(view.state)) return false;
          if (event.shiftKey) return goToNextCell(-1)(view.state, view.dispatch, view);
          if (goToNextCell(1)(view.state, view.dispatch, view)) return true;
          // Tab at the last cell appends a new row and moves into it.
          if (!addRowAfter(view.state, view.dispatch)) return false;
          goToNextCell(1)(view.state, view.dispatch, view);
          return true;
        },
      },
    }),
);

export const colophonSchemaPlugins = [
  imageContextCtx,
  underlineSchema,
  highlightSchema,
  colorSchema,
  fontSizeSchema,
  spoilerSchema,
  safeLinkSchema,
  imageSchema,
  admonitionSchema,
  githubSchema,
  videoSchema,
  mathInlineSchema,
  mathBlockSchema,
  tableTabPlugin,
].flat() as unknown as MilkdownPlugin[];
