import { findTableAt, type TableModel } from "@colophon/core";
import { Suspense, lazy, useRef, useState } from "react";
import { t } from "../lib/i18n";
import { TableEditor } from "./TableEditor";
import type { EditorContext, MarkdownEditorHandle } from "./MarkdownEditor";

// CodeMirror 与 Markdown 渲染都压在懒加载里：打开应用时不下这个包
const MarkdownEditor = lazy(() => import("./MarkdownEditor").then((module) => ({ default: module.MarkdownEditor })));

interface Props {
  value: string;
  onChange: (value: string) => void;
  onUpload?: (file: File) => Promise<string | null>;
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

type Panel = "none" | "more" | "color" | "emoji";

export function MarkdownField({ value, onChange, onUpload, placeholder }: Props) {
  const editor = useRef<MarkdownEditorHandle | null>(null);
  const [preview, setPreview] = useState(false);
  const [html, setHtml] = useState("");
  const [rendering, setRendering] = useState(false);
  const [panel, setPanel] = useState<Panel>("none");
  const [moreOpen, setMoreOpen] = useState(false);
  const [context, setContext] = useState<EditorContext>({ line: 1, inTable: false });
  const [table, setTable] = useState<{ model: TableModel; line: number } | null>(null);
  const [markers, setMarkers] = useState<boolean>(() => {
    try {
      return localStorage.getItem("colophon.markers") !== "show";
    } catch {
      return true;
    }
  });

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
      return;
    }
    setRendering(true);
    try {
      const [{ marked }, { default: DOMPurify }, katex] = await Promise.all([
        import("marked"),
        import("dompurify"),
        import("marked-katex-extension"),
      ]);
      await import("katex/dist/katex.min.css");
      marked.use(katex.default({ throwOnError: false, output: "html" }));
      const raw = await marked.parse(withFootnotes(value));
      // 显示的是学生自己的内容，但不能让它在我们的域里执行脚本（token 在 sessionStorage）
      setHtml(DOMPurify.sanitize(raw));
      setPreview(true);
    } finally {
      setRendering(false);
    }
  };

  const run = (action: () => void) => {
    setPanel("none");
    action();
  };

  const tools = [
    { key: "bold", label: "B", title: t("editor.bold"), run: () => editor.current?.wrap("**") },
    { key: "italic", label: "I", title: t("editor.italic"), run: () => editor.current?.wrap("*") },
    { key: "strike", label: "S̶", title: t("editor.strike"), run: () => editor.current?.wrap("~~") },
    { key: "underline", label: "U̲", title: t("editor.underline"), run: () => editor.current?.wrap("<u>", "</u>") },
    { key: "mark", label: "▨", title: t("editor.highlight"), run: () => editor.current?.wrap("<mark>", "</mark>") },
  ];

  const more = [
    { key: "h1", label: t("editor.h1"), run: () => editor.current?.prefixLines("# ") },
    { key: "h2", label: t("editor.h2"), run: () => editor.current?.prefixLines("## ") },
    { key: "h3", label: t("editor.h3"), run: () => editor.current?.prefixLines("### ") },
    { key: "list", label: t("editor.list"), run: () => editor.current?.prefixLines("- ") },
    { key: "ordered", label: t("editor.ordered"), run: () => editor.current?.prefixLines((index) => `${index + 1}. `) },
    { key: "task", label: t("editor.task"), run: () => editor.current?.prefixLines("- [ ] ") },
    { key: "quote", label: t("editor.quote"), run: () => editor.current?.prefixLines("> ") },
    { key: "code", label: t("editor.code"), run: () => editor.current?.wrap("`") },
    { key: "codeBlock", label: t("editor.codeBlock"), run: () => editor.current?.insertBlock("```\n\n```") },
    { key: "link", label: t("editor.link"), run: () => editor.current?.wrap("[", "](https://)") },
    { key: "table", label: t("editor.table"), run: () => editor.current?.insertBlock("| 列 1 | 列 2 |\n| --- | --- |\n|  |  |") },
    { key: "hr", label: t("editor.hr"), run: () => editor.current?.insertBlock("---") },
    { key: "math", label: t("editor.math"), run: () => editor.current?.wrap("$") },
    { key: "mathBlock", label: t("editor.mathBlock"), run: () => editor.current?.insertBlock("$$\n\n$$") },
    { key: "footnote", label: t("editor.footnote"), run: () => editor.current?.insertText("[^1]") },
  ];

  return (
    <div className="md-field">
      <div className="md-toolbar">
        {!preview && (
          <>
            {tools.map((tool) => (
              <button
                key={tool.key}
                type="button"
                className="md-tool"
                title={tool.title}
                aria-label={tool.title}
                onMouseDown={(event) => event.preventDefault()}
                onClick={tool.run}
              >
                {tool.label}
              </button>
            ))}
            <span className="md-tool-sep" />
            <button
              type="button"
              className={`md-tool ${moreOpen ? "is-on" : ""}`}
              title={t("editor.more")}
              aria-label={t("editor.more")}
              aria-expanded={moreOpen}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setMoreOpen((open) => !open)}
            >
              ⋯
            </button>
            <button
              type="button"
              className={`md-tool ${panel === "color" ? "is-on" : ""}`}
              title={t("editor.color")}
              aria-label={t("editor.color")}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setPanel(panel === "color" ? "none" : "color")}
            >
              A
            </button>
            <button
              type="button"
              className={`md-tool ${markers ? "" : "is-on"}`}
              title={markers ? t("editor.showMarkers") : t("editor.hideMarkers")}
              aria-label={markers ? t("editor.showMarkers") : t("editor.hideMarkers")}
              onMouseDown={(event) => event.preventDefault()}
              onClick={toggleMarkers}
            >
              ¶
            </button>
            {context.inTable && (
              <button
                type="button"
                className="md-tool md-tool-wide"
                title={t("editor.editTable")}
                aria-label={t("editor.editTable")}
                onMouseDown={(event) => event.preventDefault()}
                onClick={openTable}
              >
                {t("editor.editTable")}
              </button>
            )}
            <button
              type="button"
              className={`md-tool ${panel === "emoji" ? "is-on" : ""}`}
              title={t("editor.emoji")}
              aria-label={t("editor.emoji")}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setPanel(panel === "emoji" ? "none" : "emoji")}
            >
              ☺
            </button>
          </>
        )}
        <span className="grow" />
        <button type="button" className="btn btn-sm" onClick={togglePreview} disabled={rendering}>
          {rendering ? t("editor.rendering") : preview ? t("editor.backToEdit") : t("editor.preview")}
        </button>
      </div>

      {!preview && moreOpen && (
        <div className="md-panel md-panel-grid">
          {more.map((tool) => (
            <button
              key={tool.key}
              type="button"
              className="md-panel-item"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => run(tool.run)}
            >
              {tool.label}
            </button>
          ))}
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
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => run(() => editor.current?.wrap(`<span style="font-size:${size}">`, "</span>"))}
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
                onClick={() => run(() => editor.current?.wrap(`<span style="color:${color}">`, "</span>"))}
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
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => run(() => editor.current?.insertText(emoji))}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}

      {preview ? (
        value.trim() === "" ? (
          <p className="hint" style={{ padding: "12px 4px" }}>
            {t("editor.previewEmpty")}
          </p>
        ) : (
          <div className="md-preview" dangerouslySetInnerHTML={{ __html: html }} />
        )
      ) : (
        <Suspense fallback={<div className="md-loading">{t("editor.loadingEditor")}</div>}>
          <MarkdownEditor
            ref={editor}
            value={value}
            onChange={onChange}
            onUpload={onUpload}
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
