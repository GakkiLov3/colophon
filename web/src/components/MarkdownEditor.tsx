import { basicSetup } from "codemirror";
import { markdown } from "@codemirror/lang-markdown";
import { EditorSelection, EditorState } from "@codemirror/state";
import { EditorView, keymap, placeholder as placeholderExt } from "@codemirror/view";
import { defaultKeymap, indentWithTab } from "@codemirror/commands";
import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from "react";
import { t } from "../lib/i18n";

export interface MarkdownEditorHandle {
  wrap: (before: string, after?: string) => void;
  prefixLines: (prefix: string | ((index: number) => string)) => void;
  /** 插入一段独立内容（前后各留一个空行），用于代码块、表格、分割线 */
  insertBlock: (text: string) => void;
  /** 在光标处插入，不额外留空行 */
  insertText: (text: string) => void;
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  /** 上传一张图片，返回站内路径；返回 null 表示失败 */
  onUpload?: (file: File) => Promise<string | null>;
  placeholder?: string;
}

const theme = EditorView.theme({
  "&": {
    fontSize: "15px",
    color: "var(--ink)",
    backgroundColor: "transparent",
  },
  ".cm-content": {
    fontFamily: "var(--font-mono), ui-monospace, monospace",
    padding: "10px 0",
    lineHeight: "1.7",
    caretColor: "var(--ink)",
  },
  ".cm-scroller": { fontFamily: "inherit", overflow: "auto" },
  ".cm-line": { padding: "0 4px" },
  ".cm-cursor": { borderLeftColor: "var(--ink)" },
  "&.cm-focused": { outline: "none" },
  ".cm-activeLine": { backgroundColor: "transparent" },
  ".cm-selectionBackground, ::selection": { backgroundColor: "rgba(161, 255, 203, 0.35) !important" },
  "&.cm-focused .cm-selectionBackground": { backgroundColor: "rgba(161, 255, 203, 0.5) !important" },
  ".cm-gutters": { backgroundColor: "transparent", border: "none", color: "var(--muted)" },
  ".cm-placeholder": { color: "var(--muted)" },
  ".cm-panels": { backgroundColor: "var(--panel)", color: "var(--ink)" },
});

export const MarkdownEditor = forwardRef<MarkdownEditorHandle, Props>(function MarkdownEditor(
  { value, onChange, onUpload, placeholder },
  ref,
) {
  const host = useRef<HTMLDivElement | null>(null);
  const view = useRef<EditorView | null>(null);
  const change = useRef(onChange);
  const upload = useRef(onUpload);
  const [uploading, setUploading] = useState(0);
  change.current = onChange;
  upload.current = onUpload;

  // 新建一次 CodeMirror；父组件的 value 变化走下面的 effect 同步，避免每次按键重建
  useEffect(() => {
    if (!host.current) return;
    const instance = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          basicSetup,
          markdown(),
          placeholderExt(placeholder ?? ""),
          EditorView.lineWrapping,
          theme,
          keymap.of([
            ...defaultKeymap,
            indentWithTab,
            {
              key: "Mod-b",
              run: (target) => wrapIn(target, "**"),
            },
            {
              key: "Mod-i",
              run: (target) => wrapIn(target, "*"),
            },
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) change.current(update.state.doc.toString());
          }),
          EditorView.domEventHandlers({
            paste: (event, target) => handleFiles(event, target),
            drop: (event, target) => handleFiles(event, target),
          }),
        ],
      }),
    });
    view.current = instance;

    function handleFiles(event: ClipboardEvent | DragEvent, target: EditorView): boolean {
      const files = event instanceof ClipboardEvent ? event.clipboardData?.files : event.dataTransfer?.files;
      if (!files || files.length === 0) return false;
      const images = [...files].filter((file) => file.type.startsWith("image/"));
      if (images.length === 0) return false;
      if (!upload.current) return false;
      event.preventDefault();
      void (async () => {
        for (const file of images) {
          setUploading((count) => count + 1);
          try {
            const path = await upload.current!(file);
            if (path) {
              target.dispatch(
                target.state.changeByRange((range) => ({
                  changes: { from: range.from, to: range.to, insert: `![](${path})` },
                  range: EditorSelection.cursor(range.from + `![](${path})`.length),
                })),
              );
            }
          } finally {
            setUploading((count) => Math.max(0, count - 1));
          }
        }
        target.focus();
      })();
      return true;
    }

    return () => {
      instance.destroy();
      view.current = null;
    };
    // 只挂载一次：value 的后续变化由下面那个 effect 处理
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 外部值变（例如切到别的文章、切换到阅读模式再回来）时同步，但不打断用户正在输入的选区
  useEffect(() => {
    const instance = view.current;
    if (!instance) return;
    if (instance.state.doc.toString() === value) return;
    instance.dispatch({ changes: { from: 0, to: instance.state.doc.length, insert: value } });
  }, [value]);

  useImperativeHandle(ref, () => ({
    wrap: (before, after = before) => {
      const instance = view.current;
      if (!instance) return;
      wrapIn(instance, before, after);
      instance.focus();
    },
    prefixLines: (prefix) => {
      const instance = view.current;
      if (!instance) return;
      togglePrefix(instance, prefix);
      instance.focus();
    },
    insertBlock: (text) => {
      const instance = view.current;
      if (!instance) return;
      const { from } = instance.state.selection.main;
      const before = instance.state.doc.sliceString(0, from);
      const lead = before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
      const insert = `${lead}${text}\n`;
      instance.dispatch({
        changes: { from, insert },
        selection: EditorSelection.cursor(from + insert.length),
      });
      instance.focus();
    },
    insertText: (text) => {
      const instance = view.current;
      if (!instance) return;
      instance.dispatch(instance.state.replaceSelection(text));
      instance.focus();
    },
  }));

  return (
    <div className="md-editor">
      <div className="md-host" ref={host} />
      {uploading > 0 && <span className="hint md-uploading">{t("editor.uploading")}</span>}
    </div>
  );
});

function wrapIn(view: EditorView, before: string, after = before): boolean {
  const ranges = view.state.selection.ranges;
  const changes = ranges.map((range) => {
    const selected = view.state.sliceDoc(range.from, range.to);
    return { from: range.from, to: range.to, insert: `${before}${selected}${after}` };
  });
  const cursor = ranges.map((range, index) => {
    const selected = view.state.sliceDoc(range.from, range.to);
    return EditorSelection.cursor(range.from + changes[index]!.insert.length - (selected ? after.length : 0));
  });
  view.dispatch({ changes, selection: EditorSelection.create(cursor, view.state.selection.mainIndex) });
  return true;
}

function togglePrefix(view: EditorView, prefix: string | ((index: number) => string)): void {
  const range = view.state.selection.main;
  const first = view.state.doc.lineAt(range.from).number;
  const last = view.state.doc.lineAt(range.to).number;
  const lines = [];
  for (let number = first; number <= last; number += 1) lines.push(view.state.doc.line(number));
  const allPrefixed = typeof prefix === "string" && lines.every((line) => line.text.startsWith(prefix));
  const changes = lines.map((line) => {
    if (allPrefixed && typeof prefix === "string") {
      return { from: line.from, to: line.from + prefix.length, insert: "" };
    }
    const text = typeof prefix === "function" ? prefix(line.number - first) : prefix;
    return { from: line.from, to: line.from, insert: text };
  });
  view.dispatch({ changes });
}
