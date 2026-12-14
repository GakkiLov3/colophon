import { findTableAt, isSafeHttpUrl, parseGithubRepo, type TableModel, type UploadContext } from "@colophon/core";
import { Fragment, Suspense, lazy, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { t } from "../lib/i18n";
import { imageMarkdown } from "../lib/markdown-image";
import { renderPreviewHtml } from "../lib/markdown-preview";
import { TableEditor } from "./TableEditor";
import type { EditorContext, EditorUploadResult, MarkdownEditorHandle } from "./MarkdownEditor";

// CodeMirror 与 Markdown 渲染都压在懒加载里：打开应用时不下这个包
const MarkdownEditor = lazy(() => import("./MarkdownEditor").then((module) => ({ default: module.MarkdownEditor })));

interface Props {
  value: string;
  onChange: (value: string) => void;
  onUpload?: (file: File, context?: UploadContext) => Promise<string | null>;
  uploadContext?: UploadContext;
  placeholder?: string;
}

/**
 * marked 没有脚注；站点会渲染，预览也得渲染，否则两边对不上。
 * 只做最小实现：正文里的 [^k] 变成上标，末尾的 [^k]: 定义变成脚注列表。
 */
function withFootnotes(input: string): string {
  const definitions = new Map<string, string>();
  const body = input.replace(/^\[\^([^\]]+)\]:\s*(.+)$/gm, (_, key, text) => {
    definitions.set(String(key), String(text).trim());
    return "";
  });
  if (definitions.size === 0) return input;

  const notes: string[] = [];
  const replaced = body.replace(/\[\^([^\]]+)\]/g, (match, key) => {
    const text = definitions.get(String(key));
    if (text === undefined) return match;
    let index = notes.findIndex((note) => note === text);
    if (index < 0) {
      notes.push(text);
      index = notes.length - 1;
    }
    return `[<sup>${index + 1}</sup>](#fn-${index + 1})`;
  });
  if (notes.length === 0) return replaced;
  const list = notes.map((text, index) => `${index + 1}. ${text}`).join("\n");
  return `${replaced}\n\n<div class="md-footnotes">\n\n${list}\n\n</div>\n`;
}

const COLOR_PRESETS = ["#c0392b", "#d35400", "#b7950b", "#1e8449", "#1a5276", "#6c3483", "#7b241c", "#2c3e50"];
const EMOJI = [
  "😀", "😄", "😅", "🙂", "😉", "😍", "🤔", "😮", "😢", "😭",
  "👍", "👏", "🙏", "💡", "🔥", "✨", "🎉", "❤️", "⭐", "✅",
  "📌", "📝", "📷", "🎵", "☕", "🌱", "🌙", "☀️", "🚀", "🧩",
];

type Panel = "none" | "more" | "color" | "emoji" | "video" | "github";

type IconName =
  | "bold" | "italic" | "strike" | "underline" | "highlight"
  | "more" | "color" | "video" | "markers" | "emoji" | "table" | "image"
  | "h1" | "h2" | "h3" | "list" | "ordered" | "task" | "quote"
  | "code" | "codeBlock" | "link" | "hr" | "math" | "mathBlock" | "footnote"
  | "admonition" | "github" | "spoiler";

const ICON_SHAPES: Record<IconName, ReactNode> = {
  bold: (
    <>
      <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7z" />
      <path d="M7 12h7a3.5 3.5 0 0 1 0 7H7z" />
    </>
  ),
  italic: <path d="M19 5h-9M14 19H5M15 5l-6 14" />,
  strike: <path d="M16 5H9a3 3 0 0 0-3 3c0 1 .4 1.7 1 2.2M8 19h7a3 3 0 0 0 3-3c0-.6-.2-1.2-.5-1.7M4 12h16" />,
  underline: <path d="M6 4v6a6 6 0 0 0 12 0V4M4 20h16" />,
  highlight: <path d="m9 11-6 6v3h9l3-3M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4Z" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  color: (
    <>
      <path d="M12 21a9 9 0 1 1 8.5-12H17a2 2 0 0 0-1.8 2.9c.4.8.1 1.7-.7 2.1H13a2 2 0 0 0-1 3.7c.3 1.4-.3 1.9-1 2.3Z" />
      <circle cx="7.5" cy="11" r="1" />
      <circle cx="10.5" cy="7" r="1" />
      <circle cx="14.5" cy="7" r="1" />
    </>
  ),
  video: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m10 9 5 3-5 3z" />
    </>
  ),
  markers: <path d="M13 5v15M17 5v15M19 5H9.5a4.5 4.5 0 0 0 0 9H13" />,
  emoji: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" />
    </>
  ),
  table: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18M3 15h18M9 5v14" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m21 16-5-5-8 8" />
    </>
  ),
  h1: <path d="M4 5v14M12 5v14M4 12h8M16 9l2.5-2v12" />,
  h2: <path d="M4 5v14M12 5v14M4 12h8M16 8a2.5 2.5 0 1 1 4 2l-4 6h5" />,
  h3: <path d="M4 5v14M12 5v14M4 12h8M16 8a2.4 2.4 0 1 1 3.5 2.1 2.5 2.5 0 1 1-3.5 2.4" />,
  list: (
    <>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  ordered: <path d="M10 6h10M10 12h10M10 18h10M4 5h1.5v4M4 13h2.5l-2.5 3h2.5" />,
  task: <path d="M9 6h11M9 12h11M9 18h11M3 6l1.5 1.5L6.5 5M3 12l1.5 1.5L6.5 11M3 18l1.5 1.5L6.5 17" />,
  quote: <path d="M9 7H5a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h2c0 2-1 3-3 3M20 7h-4a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h2c0 2-1 3-3 3" />,
  code: <path d="m9 7-5 5 5 5M15 7l5 5-5 5" />,
  codeBlock: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="m9 9-2.5 3L9 15M15 9l2.5 3L15 15" />
    </>
  ),
  link: <path d="M10 13a5 5 0 0 0 7.1.5l2.4-2.4a5 5 0 0 0-7-7L11 5.6M14 11a5 5 0 0 0-7.1-.5L4.5 12.9a5 5 0 0 0 7 7L13 18.4" />,
  hr: <path d="M4 12h16" />,
  math: <path d="M18 5H6l6 7-6 7h12" />,
  mathBlock: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M15 8H9l3 4-3 4h6" />
    </>
  ),
  footnote: (
    <>
      <path d="M4 6h16M4 12h10M4 18h7M17 13v7M13.5 16.5h7" />
    </>
  ),
  admonition: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7.5h.01" />
    </>
  ),
  github: (
    <path
      fill="currentColor"
      stroke="none"
      d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.4-5.25 5.69.41.36.78 1.06.78 2.14 0 1.54-.01 2.78-.01 3.16 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"
    />
  ),
  spoiler: <path d="M3 3l18 18M10.6 10.6a3 3 0 0 0 4.2 4.2M9.9 5.2A10.5 10.5 0 0 1 12 5c6 0 10 7 10 7a17.5 17.5 0 0 1-3.2 4.1M6.3 6.4A17.6 17.6 0 0 0 2 12s4 7 10 7a9.8 9.8 0 0 0 5.2-1.5" />,
};

function Icon({ name }: { name: IconName }) {
  return (
    <svg
      className="md-tool-icon"
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICON_SHAPES[name]}
    </svg>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 权限或非安全上下文失败时走 execCommand 兜底
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export function MarkdownField({ value, onChange, onUpload, uploadContext, placeholder }: Props) {
  const editor = useRef<MarkdownEditorHandle | null>(null);
  const [preview, setPreview] = useState(false);
  const [html, setHtml] = useState("");
  const [rendering, setRendering] = useState(false);
  const [panel, setPanel] = useState<Panel>("none");
  const [context, setContext] = useState<EditorContext>({ line: 1, inTable: false });
  const [table, setTable] = useState<{ model: TableModel; line: number } | null>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [videoError, setVideoError] = useState("");
  const [githubRepo, setGithubRepo] = useState("");
  const [githubError, setGithubError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const copyTimer = useRef<number | null>(null);
  const [altPrompt, setAltPrompt] = useState<{ path: string } | null>(null);
  const [altValue, setAltValue] = useState("");
  const altInput = useRef<HTMLInputElement | null>(null);
  const altQueue = useRef<{ path: string; resolve: (alt: string | null) => void }[]>([]);
  const altActive = useRef<{ path: string; resolve: (alt: string | null) => void } | null>(null);
  const imageInput = useRef<HTMLInputElement | null>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [markers, setMarkers] = useState<boolean>(() => {
    try {
      return localStorage.getItem("colophon.markers") !== "show";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    return () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!altPrompt) return;
    altInput.current?.focus();
  }, [altPrompt]);

  const showNextAlt = () => {
    const next = altQueue.current.shift();
    if (!next) {
      altActive.current = null;
      setAltPrompt(null);
      setAltValue("");
      return;
    }
    altActive.current = next;
    setAltValue("");
    setAltPrompt({ path: next.path });
  };

  const askAlt = (path: string) =>
    new Promise<string | null>((resolve) => {
      altQueue.current.push({ path, resolve });
      if (!altActive.current) showNextAlt();
    });

  const settleAlt = (alt: string | null) => {
    const active = altActive.current;
    if (!active) return;
    active.resolve(alt);
    showNextAlt();
  };

  const uploadWithAlt = async (file: File): Promise<{ path: string; alt: string } | null> => {
    if (!onUpload) return null;
    const path = uploadContext ? await onUpload(file, uploadContext) : await onUpload(file);
    if (!path) return null;
    const alt = await askAlt(path);
    return { path, alt: alt ?? "" };
  };

  const toggleMarkers = () => {
    const next = !markers;
    setMarkers(next);
    try {
      localStorage.setItem("colophon.markers", next ? "hide" : "show");
    } catch {
      // 存不了就算了，只影响下次进来时的默认值
    }
  };

  const openTable = () => {
    const found = findTableAt(value, context.line);
    if (!found) return;
    setTable({ model: found.model, line: found.startLine });
  };

  const togglePreview = async () => {
    if (preview) {
      setPreview(false);
      setCopyStatus("");
      return;
    }
    setRendering(true);
    try {
      const next = await renderPreviewHtml(withFootnotes(value), {
        copy: t("editor.copy"),
        copyAria: t("editor.copyCode"),
      });
      setHtml(next);
      setPreview(true);
      setPanel("none");
    } finally {
      setRendering(false);
    }
  };

  const announce = (text: string) => {
    setCopyStatus(text);
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopyStatus(""), 2000);
  };

  const handlePreviewClick = async (event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const copyButton = target.closest<HTMLElement>("[data-copy-code]");
    if (copyButton) {
      const code = copyButton.closest(".md-code")?.querySelector("code")?.textContent ?? "";
      const ok = await copyText(code);
      announce(ok ? t("editor.copied") : t("editor.copyFailed"));
      return;
    }
    const spoiler = target.closest<HTMLElement>(".colophon-spoiler");
    if (spoiler) spoiler.classList.toggle("is-revealed");
  };

  const handlePreviewKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const target = event.target as HTMLElement | null;
    if (!target || !target.classList.contains("colophon-spoiler")) return;
    event.preventDefault();
    target.classList.toggle("is-revealed");
  };

  const activate = (action: () => void) => {
    setPanel("none");
    action();
  };

  const togglePanel = (next: Panel) => {
    setPanel((current) => (current === next ? "none" : next));
    setVideoError("");
    setGithubError("");
  };

  const openVideoPanel = () => {
    setVideoError("");
    setPanel("video");
  };

  const openGithubPanel = () => {
    setGithubError("");
    setPanel("github");
  };

  const insertVideo = () => {
    const raw = videoUrl.trim();
    if (!isSafeHttpUrl(raw)) {
      setVideoError(t("editor.videoInvalid"));
      return;
    }
    const safe = raw.replace(/"/g, "%22").replace(/}/g, "%7D");
    editor.current?.insertBlock(`::video{src="${safe}"}`);
    setPanel("none");
    setVideoUrl("");
    setVideoError("");
  };

  const insertGithub = () => {
    const repo = parseGithubRepo(githubRepo);
    if (!repo) {
      setGithubError(t("editor.githubInvalid"));
      return;
    }
    editor.current?.insertBlock(`::github{repo="${repo}"}`);
    setPanel("none");
    setGithubRepo("");
    setGithubError("");
  };

  const inlineTools: { key: string; icon: IconName; title: string; run: () => void }[] = [
    { key: "bold", icon: "bold", title: t("editor.bold"), run: () => editor.current?.wrap("**") },
    { key: "italic", icon: "italic", title: t("editor.italic"), run: () => editor.current?.wrap("*") },
    { key: "strike", icon: "strike", title: t("editor.strike"), run: () => editor.current?.wrap("~~") },
    { key: "underline", icon: "underline", title: t("editor.underline"), run: () => editor.current?.wrap("<u>", "</u>") },
    { key: "highlight", icon: "highlight", title: t("editor.highlight"), run: () => editor.current?.wrap("<mark>", "</mark>") },
  ];

  const moreGroups: { key: string; items: { key: string; icon: IconName; title: string; run: () => void }[] }[] = [
    {
      key: "headings",
      items: [
        { key: "h1", icon: "h1", title: t("editor.h1"), run: () => editor.current?.prefixLines("# ") },
        { key: "h2", icon: "h2", title: t("editor.h2"), run: () => editor.current?.prefixLines("## ") },
        { key: "h3", icon: "h3", title: t("editor.h3"), run: () => editor.current?.prefixLines("### ") },
      ],
    },
    {
      key: "lists",
      items: [
        { key: "list", icon: "list", title: t("editor.list"), run: () => editor.current?.prefixLines("- ") },
        { key: "ordered", icon: "ordered", title: t("editor.ordered"), run: () => editor.current?.prefixLines((index) => `${index + 1}. `) },
        { key: "task", icon: "task", title: t("editor.task"), run: () => editor.current?.prefixLines("- [ ] ") },
        { key: "quote", icon: "quote", title: t("editor.quote"), run: () => editor.current?.prefixLines("> ") },
      ],
    },
    {
      key: "blocks",
      items: [
        { key: "code", icon: "code", title: t("editor.code"), run: () => editor.current?.wrap("`") },
        { key: "codeBlock", icon: "codeBlock", title: t("editor.codeBlock"), run: () => editor.current?.insertBlock("```\n\n```") },
        { key: "link", icon: "link", title: t("editor.link"), run: () => editor.current?.wrap("[", "](https://)") },
        { key: "table", icon: "table", title: t("editor.table"), run: () => editor.current?.insertBlock("| 列 1 | 列 2 |\n| --- | --- |\n|  |  |") },
        { key: "hr", icon: "hr", title: t("editor.hr"), run: () => editor.current?.insertBlock("---") },
      ],
    },
    {
      key: "math",
      items: [
        { key: "math", icon: "math", title: t("editor.math"), run: () => editor.current?.wrap("$") },
        { key: "mathBlock", icon: "mathBlock", title: t("editor.mathBlock"), run: () => editor.current?.insertBlock("$$\n\n$$") },
        { key: "footnote", icon: "footnote", title: t("editor.footnote"), run: () => editor.current?.insertText("[^1]") },
      ],
    },
    {
      key: "extras",
      items: [
        { key: "admonition", icon: "admonition", title: t("editor.admonition"), run: () => editor.current?.insertBlock(":::note\n\n:::") },
        { key: "github", icon: "github", title: t("editor.github"), run: openGithubPanel },
        { key: "spoiler", icon: "spoiler", title: t("editor.spoiler"), run: () => editor.current?.wrap(":spoiler[", "]") },
        { key: "video", icon: "video", title: t("editor.video"), run: openVideoPanel },
      ],
    },
  ];

  const editorUpload = onUpload
    ? async (file: File): Promise<EditorUploadResult | null> => uploadWithAlt(file)
    : undefined;

  return (
    <div className="md-field">
      <div className="md-toolbar">
        {!preview && (
          <>
            <div className="md-tool-group">
              {inlineTools.map((tool) => (
                <button
                  key={tool.key}
                  type="button"
                  className="md-tool"
                  data-tip={tool.title}
                  title={tool.title}
                  aria-label={tool.title}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={tool.run}
                >
                  <Icon name={tool.icon} />
                </button>
              ))}
            </div>
            <span className="md-tool-sep" aria-hidden="true" />
            <div className="md-tool-group">
              <button
                type="button"
                className={`md-tool ${panel === "more" ? "is-on" : ""}`}
                data-tip={t("editor.more")}
                title={t("editor.more")}
                aria-label={t("editor.more")}
                aria-expanded={panel === "more"}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => togglePanel("more")}
              >
                <Icon name="more" />
              </button>
              <button
                type="button"
                className={`md-tool ${panel === "color" ? "is-on" : ""}`}
                data-tip={t("editor.color")}
                title={t("editor.color")}
                aria-label={t("editor.color")}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => togglePanel("color")}
              >
                <Icon name="color" />
              </button>
              <button
                type="button"
                className={`md-tool ${panel === "video" ? "is-on" : ""}`}
                data-tip={t("editor.video")}
                title={t("editor.video")}
                aria-label={t("editor.video")}
                onClick={() => (panel === "video" ? setPanel("none") : openVideoPanel())}
              >
                <Icon name="video" />
              </button>
              <button
                type="button"
                className={`md-tool ${panel === "emoji" ? "is-on" : ""}`}
                data-tip={t("editor.emoji")}
                title={t("editor.emoji")}
                aria-label={t("editor.emoji")}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => togglePanel("emoji")}
              >
                <Icon name="emoji" />
              </button>
              {onUpload && (
                <>
                  <button
                    type="button"
                    className="md-tool"
                    data-tip={t("editor.image")}
                    title={t("editor.image")}
                    aria-label={t("editor.image")}
                    disabled={imageBusy}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => imageInput.current?.click()}
                  >
                    <Icon name="image" />
                  </button>
                  <input
                    ref={imageInput}
                    type="file"
                    className="sr-only"
                    tabIndex={-1}
                    aria-hidden="true"
                    accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml,image/avif"
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (!file) return;
                      setImageBusy(true);
                      try {
                        const result = await uploadWithAlt(file);
                        if (result) editor.current?.insertText(imageMarkdown(result.path, result.alt));
                      } finally {
                        setImageBusy(false);
                      }
                    }}
                  />
                </>
              )}
            </div>
            <span className="md-tool-sep" aria-hidden="true" />
            <div className="md-tool-group">
              {context.inTable && (
                <button
                  type="button"
                  className="md-tool"
                  data-tip={t("editor.editTable")}
                  title={t("editor.editTable")}
                  aria-label={t("editor.editTable")}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={openTable}
                >
                  <Icon name="table" />
                </button>
              )}
              <button
                type="button"
                className={`md-tool ${markers ? "" : "is-on"}`}
                data-tip={markers ? t("editor.showMarkers") : t("editor.hideMarkers")}
                title={markers ? t("editor.showMarkers") : t("editor.hideMarkers")}
                aria-label={markers ? t("editor.showMarkers") : t("editor.hideMarkers")}
                onMouseDown={(event) => event.preventDefault()}
                onClick={toggleMarkers}
              >
                <Icon name="markers" />
              </button>
            </div>
          </>
        )}
        <span className="grow" />
        <button
          type="button"
          className="btn btn-sm"
          aria-label={rendering ? t("editor.rendering") : preview ? t("editor.backToEdit") : t("editor.preview")}
          onClick={togglePreview}
          disabled={rendering}
        >
          {rendering ? t("editor.rendering") : preview ? t("editor.backToEdit") : t("editor.preview")}
        </button>
      </div>

      {!preview && panel === "more" && (
        <div className="md-panel">
          <div className="md-panel-grid">
            {moreGroups.map((group, index) => (
              <Fragment key={group.key}>
                {index > 0 && <span className="md-tool-sep" aria-hidden="true" />}
                <div className="md-panel-group">
                  {group.items.map((tool) => (
                    <button
                      key={tool.key}
                      type="button"
                      className="md-tool md-panel-item"
                      data-tip={tool.title}
                      title={tool.title}
                      aria-label={tool.title}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => activate(tool.run)}
                    >
                      <Icon name={tool.icon} />
                    </button>
                  ))}
                </div>
              </Fragment>
            ))}
          </div>
          <p className="hint md-panel-hint">{t("editor.previewHint")}</p>
        </div>
      )}

      {!preview && panel === "video" && (
        <div className="md-panel md-panel-form">
          <label className="md-panel-title" htmlFor="md-video-url">
            {t("editor.videoUrl")}
          </label>
          <div className="md-panel-row">
            <input
              id="md-video-url"
              className="input md-panel-input"
              value={videoUrl}
              placeholder={t("editor.videoPlaceholder")}
              aria-invalid={videoError ? true : undefined}
              aria-describedby={videoError ? "md-video-error" : undefined}
              autoFocus
              onChange={(event) => {
                setVideoUrl(event.target.value);
                if (videoError) setVideoError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  insertVideo();
                }
                if (event.key === "Escape") setPanel("none");
              }}
            />
            <button type="button" className="btn btn-sm btn-primary" aria-label={t("editor.insert")} onClick={insertVideo}>
              {t("editor.insert")}
            </button>
            <button type="button" className="btn btn-sm" aria-label={t("editor.cancel")} onClick={() => setPanel("none")}>
              {t("editor.cancel")}
            </button>
          </div>
          {videoError && (
            <span id="md-video-error" className="error-text" role="alert">
              {videoError}
            </span>
          )}
          <span className="hint">{t("editor.videoHint")}</span>
        </div>
      )}

      {!preview && panel === "github" && (
        <div className="md-panel md-panel-form">
          <label className="md-panel-title" htmlFor="md-github-repo">
            {t("editor.githubRepo")}
          </label>
          <div className="md-panel-row">
            <input
              id="md-github-repo"
              className="input md-panel-input mono"
              value={githubRepo}
              placeholder="owner/repo"
              aria-invalid={githubError ? true : undefined}
              aria-describedby={githubError ? "md-github-error" : undefined}
              autoFocus
              onChange={(event) => {
                setGithubRepo(event.target.value);
                if (githubError) setGithubError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  insertGithub();
                }
                if (event.key === "Escape") setPanel("none");
              }}
            />
            <button type="button" className="btn btn-sm btn-primary" aria-label={t("editor.insert")} onClick={insertGithub}>
              {t("editor.insert")}
            </button>
            <button type="button" className="btn btn-sm" aria-label={t("editor.cancel")} onClick={() => setPanel("none")}>
              {t("editor.cancel")}
            </button>
          </div>
          {githubError && (
            <span id="md-github-error" className="error-text" role="alert">
              {githubError}
            </span>
          )}
          <span className="hint">{t("editor.githubHint")}</span>
        </div>
      )}

      {!preview && panel === "color" && (
        <div className="md-panel">
          <span className="md-panel-title">{t("editor.fontSize")}</span>
          <div className="md-swatches">
            {["14px", "16px", "20px", "24px", "32px"].map((size) => (
              <button
                key={size}
                type="button"
                className="md-panel-item"
                aria-label={`${t("editor.fontSize")} ${size}`}
                title={`${t("editor.fontSize")} ${size}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => activate(() => editor.current?.wrap(`<span style="font-size:${size}">`, "</span>"))}
              >
                {size.replace("px", "")}
              </button>
            ))}
          </div>
          <span className="md-panel-title">{t("editor.color")}</span>
          <div className="md-swatches">
            {COLOR_PRESETS.map((color) => (
              <button
                key={color}
                type="button"
                className="md-swatch"
                style={{ background: color }}
                aria-label={color}
                title={color}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => activate(() => editor.current?.wrap(`<span style="color:${color}">`, "</span>"))}
              />
            ))}
          </div>
          <p className="hint" style={{ margin: "6px 0 0" }}>{t("editor.richHint")}</p>
        </div>
      )}

      {!preview && panel === "emoji" && (
        <div className="md-panel">
          <div className="md-swatches">
            {EMOJI.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className="md-emoji"
                aria-label={emoji}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => activate(() => editor.current?.insertText(emoji))}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}

      {altPrompt && (
        <div
          className="md-alt-prompt"
          role="dialog"
          aria-modal="false"
          aria-labelledby="md-alt-prompt-label"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              if (event.nativeEvent.isComposing) return;
              event.preventDefault();
              event.stopPropagation();
              settleAlt(null);
            }
          }}
        >
          <div className="md-panel-form">
            <label id="md-alt-prompt-label" className="md-panel-title" htmlFor="md-alt-input">
              {t("editor.altPrompt")}
            </label>
            <div className="md-panel-row">
              <input
                ref={altInput}
                id="md-alt-input"
                className="input md-panel-input"
                value={altValue}
                placeholder={t("editor.altPlaceholder")}
                autoComplete="off"
                onChange={(event) => setAltValue(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    settleAlt(altValue);
                  }
                }}
              />
              <button type="button" className="btn btn-sm" onClick={() => settleAlt(null)}>
                {t("editor.altSkip")}
              </button>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => settleAlt(altValue)}>
                {t("editor.altConfirm")}
              </button>
            </div>
          </div>
        </div>
      )}

      {preview ? (
        value.trim() === "" ? (
          <p className="hint" style={{ padding: "12px 4px" }}>
            {t("editor.previewEmpty")}
          </p>
        ) : (
          <>
            <div className="md-preview-bar">
              <span className="hint">{t("editor.previewHint")}</span>
              <span className="md-copy-status" role="status" aria-live="polite">
                {copyStatus}
              </span>
            </div>
            <div
              className="md-preview"
              onClick={handlePreviewClick}
              onKeyDown={handlePreviewKeyDown}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </>
        )
      ) : (
        <Suspense fallback={<div className="md-loading">{t("editor.loadingEditor")}</div>}>
          <MarkdownEditor
            ref={editor}
            value={value}
            onChange={onChange}
            onUpload={editorUpload}
            placeholder={placeholder}
            hideMarkers={markers}
            onContext={setContext}
          />
        </Suspense>
      )}

      {table && (
        <TableEditor
          model={table.model}
          onCancel={() => setTable(null)}
          onSave={(model) => {
            editor.current?.rewriteTable(model);
            setTable(null);
          }}
        />
      )}
    </div>
  );
}
