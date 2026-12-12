import { Suspense, lazy, useRef, useState } from "react";
import { t } from "../lib/i18n";
import type { MarkdownEditorHandle } from "./MarkdownEditor";

// CodeMirror 与 Markdown 渲染都压在懒加载里：打开应用时不下这个包
const MarkdownEditor = lazy(() => import("./MarkdownEditor").then((module) => ({ default: module.MarkdownEditor })));

interface Props {
  value: string;
  onChange: (value: string) => void;
  onUpload?: (file: File) => Promise<string | null>;
  placeholder?: string;
}

export function MarkdownField({ value, onChange, onUpload, placeholder }: Props) {
  const editor = useRef<MarkdownEditorHandle | null>(null);
  const [preview, setPreview] = useState(false);
  const [html, setHtml] = useState("");
  const [rendering, setRendering] = useState(false);

  const togglePreview = async () => {
    if (preview) {
      setPreview(false);
      return;
    }
    setRendering(true);
    try {
      const [{ marked }, { default: DOMPurify }] = await Promise.all([import("marked"), import("dompurify")]);
      const raw = await marked.parse(value);
      // 显示的是学生自己的内容，但不能让它在我们的域里执行脚本（token 在 sessionStorage）
      setHtml(DOMPurify.sanitize(raw));
      setPreview(true);
    } finally {
      setRendering(false);
    }
  };

  const tools: { key: string; label: string; title: string; run: () => void }[] = [
    { key: "bold", label: "B", title: t("editor.bold"), run: () => editor.current?.wrap("**") },
    { key: "italic", label: "I", title: t("editor.italic"), run: () => editor.current?.wrap("*") },
    { key: "h2", label: "H2", title: t("editor.heading"), run: () => editor.current?.prefixLines("## ") },
    { key: "list", label: "•", title: t("editor.list"), run: () => editor.current?.prefixLines("- ") },
    { key: "ordered", label: "1.", title: t("editor.ordered"), run: () => editor.current?.prefixLines((index) => `${index + 1}. `) },
    { key: "quote", label: "❝", title: t("editor.quote"), run: () => editor.current?.prefixLines("> ") },
    { key: "code", label: "</>", title: t("editor.code"), run: () => editor.current?.wrap("`") },
    { key: "link", label: "↗", title: t("editor.link"), run: () => editor.current?.wrap("[", "](https://)") },
  ];

  return (
    <div className="md-field">
      <div className="md-toolbar">
        {!preview &&
          tools.map((tool) => (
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
        <span className="grow" />
        <button type="button" className="btn btn-sm" onClick={togglePreview} disabled={rendering}>
          {rendering ? t("editor.rendering") : preview ? t("editor.backToEdit") : t("editor.preview")}
        </button>
      </div>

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
          <MarkdownEditor ref={editor} value={value} onChange={onChange} onUpload={onUpload} placeholder={placeholder} />
        </Suspense>
      )}
    </div>
  );
}
