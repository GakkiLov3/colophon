import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Editor, defaultValueCtx, editorViewCtx, parserCtx, rootCtx } from "@milkdown/kit/core";
import { commonmark, createCodeBlockCommand, insertHrCommand, toggleBlockquoteCommand, toggleBulletListCommand, toggleEmphasisCommand, toggleOrderedListCommand, toggleStrongCommand } from "@milkdown/kit/preset/commonmark";
import { gfm, toggleStrikethroughCommand, toggleTaskListCommand } from "@milkdown/kit/preset/gfm";
import { history } from "@milkdown/kit/plugin/history";
import { clipboard } from "@milkdown/kit/plugin/clipboard";
import { listener, listenerConfigCtx, listenerCtx } from "@milkdown/kit/plugin/listener";
import { cursor } from "@milkdown/kit/plugin/cursor";
import { trailing } from "@milkdown/kit/plugin/trailing";
import { callCommand, getMarkdown, insert, replaceAll } from "@milkdown/kit/utils";
import { setBlockType, toggleMark as pmToggleMark } from "@milkdown/kit/prose/commands";
import { TextSelection } from "@milkdown/kit/prose/state";
import { addColumnAfter, addColumnBefore, addRowAfter, addRowBefore, deleteColumn, deleteRow, isInTable } from "@milkdown/kit/prose/tables";
import type { Site, UploadContext } from "@colophon/core";
import { getLocale, t } from "../lib/i18n";
import { imageMarkdown } from "../lib/markdown-image";
import { colophonRemarkPlugins, colophonSchemaPlugins, imageContextCtx, safeLinkHref } from "./schema";
import "@milkdown/kit/prose/view/style/prosemirror.css";
import "@milkdown/kit/prose/gapcursor/style/gapcursor.css";
import "katex/dist/katex.min.css";

// Keep the CodeMirror chunk lazy so the default WYSIWYG path doesn't download it.
const LazySourceEditor = lazy(() =>
  import("../components/MarkdownEditor").then((module) => ({ default: module.MarkdownEditor })),
);

export interface WysiwygEditorProps {
  value: string;
  onChange: (value: string) => void;
  onUpload?: (file: File, context?: UploadContext) => Promise<string | null>;
  uploadContext?: UploadContext;
  placeholder?: string;
  /** Current student site; used only to resolve `/uploads/...` image display URLs in the Studio. */
  site?: Pick<Site, "owner" | "repo" | "branch" | "url"> | null;
}

function isImeComposing(event: { nativeEvent: { isComposing?: boolean; keyCode?: number } }): boolean {
  return Boolean(event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229);
}

type Panel = "none" | "color" | "font" | "video" | "github" | "admonition" | "math" | "link" | "table";

const COLORS = ["#c0392b", "#d35400", "#b7950b", "#1e8449", "#1a5276", "#6c3483", "#2c3e50"];
const FONT_SIZES = ["14px", "16px", "20px", "24px", "32px"];

function icon(name: string): ReactNode {
  const common = { viewBox: "0 0 24 24", width: 17, height: 17, fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (name) {
    case "bold":
      return <svg {...common}><path d="M7 5h6a4 4 0 0 1 0 8H7zM7 13h7a3.5 3.5 0 0 1 0 7H7z" /></svg>;
    case "italic":
      return <svg {...common}><path d="M10 5h7M7 19h7M14 5l-4 14" /></svg>;
    case "strike":
      return <svg {...common}><path d="M6 12h12M16 7c0-1.7-1.8-3-4-3s-4 1.1-4 3c0 1.5 1 2.4 2.7 3M8 17c0 1.7 1.8 3 4 3s4-1.2 4-3c0-1.1-.5-1.9-1.5-2.5" /></svg>;
    case "underline":
      return <svg {...common}><path d="M7 5v7a5 5 0 0 0 10 0V5M6 20h12" /></svg>;
    case "highlight":
      return <svg {...common}><path d="M5 19h14M8 15l7-10 4 3-7 10z" /></svg>;
    case "spoiler":
      return <svg {...common}><path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z" /><path d="M4 4l16 16" /></svg>;
    case "color":
      return <svg {...common}><path d="M12 4l5 12H7zM9 13h6M4 20h16" /></svg>;
    case "font":
      return <svg {...common}><path d="M5 7V5h14v2M12 5v14M9 19h6" /></svg>;
    case "bullet":
      return <svg {...common}><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" /></svg>;
    case "ordered":
      return <svg {...common}><path d="M10 6h10M10 12h10M10 18h10M4 5h1v4M4 9h2M4 14h2l-2 3h2" /></svg>;
    case "task":
      return <svg {...common}><path d="M4 6l2 2 4-4M4 14l2 2 4-4M13 7h7M13 15h7" /></svg>;
    case "quote":
      return <svg {...common}><path d="M5 7h5v5H6c0 3 1 5 4 5M15 7h4v5h-4c0 3 1 5 4 5" /></svg>;
    case "code":
      return <svg {...common}><path d="M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14" /></svg>;
    case "table":
      return <svg {...common}><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="M3.5 10h17M3.5 14.5h17M9.5 5v14M15 5v14" /></svg>;
    case "hr":
      return <svg {...common}><path d="M4 12h16M7 7h10M7 17h10" /></svg>;
    case "image":
      return <svg {...common}><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><circle cx="9" cy="10" r="1.5" /><path d="M4 17l5-4 3 2 3-3 5 5" /></svg>;
    case "video":
      return <svg {...common}><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M10 9.5l5 2.5-5 2.5z" /></svg>;
    case "admonition":
      return <svg {...common}><path d="M12 3l9 16H3z" /><path d="M12 9v5M12 16.5h.01" /></svg>;
    case "github":
      return <svg {...common}><path d="M9 19c-4 1.2-4-2-6-2M15 21v-3.2c0-.9-.1-1.3-.5-1.8 2.8-.3 5.5-1.4 5.5-6a4.5 4.5 0 0 0-1.2-3.1 4.2 4.2 0 0 0-.1-3.1s-1-.3-3.3 1.2a11 11 0 0 0-5.8 0C7.3 3.5 6.3 3.8 6.3 3.8a4.2 4.2 0 0 0-.1 3.1A4.5 4.5 0 0 0 5 10c0 4.6 2.7 5.7 5.5 6-.4.5-.5 1-.5 1.8V21" /></svg>;
    case "math":
      return <svg {...common}><path d="M17 5H7l6 7-6 7h10M16 9l3 6M19 9l-3 6" /></svg>;
    case "link":
      return <svg {...common}><path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1" /></svg>;
    case "source":
      return <svg {...common}><path d="M8 7l-4 5 4 5M16 7l4 5-4 5M13 5l-2 14" /></svg>;
    case "wysiwyg":
      return <svg {...common}><path d="M4 6h16M4 12h10M4 18h14" /></svg>;
    default:
      return null;
  }
}

export function WysiwygEditor({ value, onChange, onUpload, uploadContext, placeholder, site }: WysiwygEditorProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const editorRef = useRef<Editor | null>(null);
  const lastValueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const onUploadRef = useRef(onUpload);
  const uploadContextRef = useRef(uploadContext);
  const siteRef = useRef(site);
  onChangeRef.current = onChange;
  onUploadRef.current = onUpload;
  uploadContextRef.current = uploadContext;
  siteRef.current = site;

  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [sourceMode, setSourceMode] = useState(false);
  const [panel, setPanel] = useState<Panel>("none");
  const [altQueue, setAltQueue] = useState<string[]>([]);
  const [altValue, setAltValue] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [repo, setRepo] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkText, setLinkText] = useState("");
  const [admonitionKind, setAdmonitionKind] = useState("note");
  const [admonitionTitle, setAdmonitionTitle] = useState("");
  const [admonitionBody, setAdmonitionBody] = useState("");
  const [mathType, setMathType] = useState<"inline" | "block">("inline");
  const [mathLatex, setMathLatex] = useState("");
  const [editingMathPos, setEditingMathPos] = useState<number | null>(null);
  const [styleLevel, setStyleLevel] = useState("0");
  const [activeMarks, setActiveMarks] = useState<Record<string, boolean>>({});
  const panelTriggerRef = useRef<HTMLElement | null>(null);
  const zh = getLocale() === "zh";

  const runAction = useCallback((action: (ctx: never) => unknown) => {
    editorRef.current?.action(action as never);
  }, []);

  const runCommand = useCallback(
    (command: { key: unknown }, payload?: unknown) => {
      runAction(callCommand(command.key as never, payload as never) as never);
    },
    [runAction],
  );

  const insertMarkdown = useCallback(
    (markdown: string, inline = false) => {
      runAction(insert(markdown, inline) as never);
    },
    [runAction],
  );

  /**
   * Insert a block-level Markdown snippet after the current top-level block.
   * Unlike the generic `insert` macro, this never replaces a previously
   * inserted atom block and leaves the cursor in an editable textblock.
   */
  const insertBlockMarkdown = useCallback(
    (markdown: string) => {
      runAction(((ctx: any) => {
        const view = ctx.get(editorViewCtx);
        const parser = ctx.get(parserCtx);
        const doc = parser(markdown);
        if (!doc || doc.childCount === 0) return;
        const { state } = view;
        const { $from } = state.selection;
        const tr = state.tr;
        let insertPos = $from.pos;
        const topNode = $from.depth >= 1 ? $from.node(1) : null;
        const start = $from.depth >= 1 ? $from.before(1) : null;
        const end = $from.depth >= 1 ? $from.after(1) : null;
        if (topNode && start !== null && end !== null && topNode.type.name === "paragraph" && topNode.content.size === 0) {
          insertPos = start;
          tr.replaceWith(start, end, doc.content);
        } else if (end !== null) {
          insertPos = end;
          tr.insert(insertPos, doc.content);
        } else {
          tr.insert(insertPos, doc.content);
        }
        const afterInsert = insertPos + doc.content.size;
        const last = doc.lastChild;
        if (last && last.isTextblock) {
          tr.setSelection(TextSelection.create(tr.doc, Math.max(insertPos + 1, afterInsert - 1)));
        } else if (last && (last.type.name === "colophonAdmonition" || last.type.name === "blockquote")) {
          const near = TextSelection.near(tr.doc.resolve(Math.max(1, afterInsert - 1)), -1);
          tr.setSelection(near);
        } else {
          const paragraph = state.schema.nodes.paragraph.create();
          tr.insert(afterInsert, paragraph);
          tr.setSelection(TextSelection.create(tr.doc, afterInsert + 1));
        }
        view.dispatch(tr.scrollIntoView());
        view.focus();
      }) as never);
    },
    [runAction],
  );

  const toggleMark = useCallback(
    (name: string, attrs?: Record<string, unknown>) => {
      runAction(((ctx: any) => {
        const view = ctx.get(editorViewCtx);
        const type = view.state.schema.marks[name];
        if (!type) return;
        pmToggleMark(type, attrs)(view.state, view.dispatch, view);
        view.focus();
      }) as never);
    },
    [runAction],
  );

  /** Replace an attributed mark (colour/font-size) instead of toggling by mark type. */
  const setMark = useCallback(
    (name: string, attrs: Record<string, unknown>) => {
      runAction(((ctx: any) => {
        const view = ctx.get(editorViewCtx);
        const type = view.state.schema.marks[name];
        if (!type) return;
        const { state } = view;
        const { from, to, empty } = state.selection;
        const tr = state.tr;
        if (empty) {
          const base = (state.storedMarks ?? state.selection.$from.marks()).filter((mark: any) => mark.type !== type);
          tr.setStoredMarks([...base, type.create(attrs)]);
        } else {
          tr.removeMark(from, to, type).addMark(from, to, type.create(attrs));
        }
        view.dispatch(tr);
        view.focus();
      }) as never);
    },
    [runAction],
  );

  const clearMark = useCallback(
    (name: string) => {
      runAction(((ctx: any) => {
        const view = ctx.get(editorViewCtx);
        const type = view.state.schema.marks[name];
        if (!type) return;
        const { state } = view;
        const { from, to, empty } = state.selection;
        const tr = state.tr;
        if (empty) {
          const base = (state.storedMarks ?? state.selection.$from.marks()).filter((mark: any) => mark.type !== type);
          tr.setStoredMarks(base);
        } else {
          tr.removeMark(from, to, type);
        }
        view.dispatch(tr);
        view.focus();
      }) as never);
    },
    [runAction],
  );

  const syncStyleFromSelection = useCallback((selection: any, storedMarks?: readonly any[] | null) => {
    try {
      const $from = selection?.$from;
      if (!$from) return;
      let level = "0";
      for (let depth = $from.depth; depth > 0; depth -= 1) {
        const node = $from.node(depth);
        if (node.type.name === "heading") {
          level = String(node.attrs.level);
          break;
        }
      }
      setStyleLevel((current) => (current === level ? current : level));
      const markSource = Array.isArray(storedMarks) ? storedMarks : (selection?.$from?.marks?.() ?? []);
      const marks = new Set<string>(markSource.map((mark: any) => mark.type?.name));
      setActiveMarks({
        bold: marks.has("strong"),
        italic: marks.has("emphasis"),
        strike: marks.has("strikethrough"),
        underline: marks.has("colophonUnderline"),
        highlight: marks.has("colophonHighlight"),
        spoiler: marks.has("colophonSpoiler"),
      });
    } catch {
      // Selection not available yet.
    }
  }, []);

  const syncStyleFromCtx = useCallback(
    (ctx: any) => {
      try {
        const view = ctx.get(editorViewCtx);
        syncStyleFromSelection(view.state.selection, view.state.storedMarks);
      } catch {
        // Editor view not ready yet.
      }
    },
    [syncStyleFromSelection],
  );

  const setStyle = useCallback(
    (level: number) => {
      runAction(((ctx: any) => {
        const view = ctx.get(editorViewCtx);
        const { schema } = view.state;
        const type = level === 0 ? schema.nodes.paragraph : schema.nodes.heading;
        if (!type) return;
        setBlockType(type, level === 0 ? {} : { level })(view.state, view.dispatch, view);
        view.focus();
      }) as never);
    },
    [runAction],
  );

  const ensureInsertionPoint = useCallback(() => {
    runAction(((ctx: any) => {
      const view = ctx.get(editorViewCtx);
      const active = document.activeElement as HTMLElement | null;
      const focusedInEditor = Boolean(active?.closest?.(".ProseMirror"));
      if (!focusedInEditor) {
        const end = view.state.doc.content.size;
        const target = TextSelection.near(view.state.doc.resolve(Math.max(1, end - 1)));
        view.dispatch(view.state.tr.setSelection(target));
      }
      view.focus();
    }) as never);
  }, [runAction]);

  const uploadFiles = useCallback(
    async (files: File[]) => {
      const upload = onUploadRef.current;
      if (!upload) return;
      ensureInsertionPoint();
      const paths: string[] = [];
      for (const file of files) {
        try {
          const path = uploadContextRef.current ? await upload(file, uploadContextRef.current) : await upload(file);
          if (path) paths.push(path);
        } catch {
          // Upload errors already surface through the parent app error banner.
        }
      }
      if (paths.length > 0) {
        setAltValue("");
        setAltQueue((queue) => [...queue, ...paths]);
      }
    },
    [ensureInsertionPoint],
  );

  useEffect(() => {
    if (sourceMode) return;
    const host = rootRef.current;
    if (!host) return;
    let cancelled = false;
    let editorInstance: Editor | null = null;
    setReady(false);
    setError("");
    void (async () => {
      try {
        const instance = Editor.make()
          .config((ctx: any) => {
            ctx.set(rootCtx, host);
            ctx.set(defaultValueCtx, lastValueRef.current);
            ctx.update(listenerConfigCtx, () => ({ debounce: 0 }));
            const currentSite = siteRef.current;
            ctx.set(
              imageContextCtx.key,
              currentSite
                ? {
                    siteUrl: currentSite.url,
                    rawRepoBase: `https://raw.githubusercontent.com/${currentSite.owner}/${currentSite.repo}/${currentSite.branch}/`,
                  }
                : null,
            );
            ctx.get(listenerCtx).markdownUpdated((_ctx: any, markdown: string) => {
              lastValueRef.current = markdown;
              onChangeRef.current(markdown);
            });
            ctx.get(listenerCtx).selectionUpdated((c: any, selection: any) => {
              let storedMarks: readonly any[] | null = null;
              try { storedMarks = c.get(editorViewCtx).state.storedMarks; } catch {}
              syncStyleFromSelection(selection, storedMarks);
            });
            ctx.get(listenerCtx).updated((c: any) => syncStyleFromCtx(c));
          })
          .use(commonmark)
          .use(gfm)
          .use(history)
          .use(clipboard)
          .use(listener)
          .use(cursor)
          .use(trailing)
          .use(colophonRemarkPlugins)
          .use(colophonSchemaPlugins);
        editorInstance = await instance.create();
        if (cancelled) {
          await editorInstance.destroy();
          return;
        }
        editorRef.current = editorInstance;
        editorInstance.action((ctx: any) => syncStyleFromCtx(ctx));
        setReady(true);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      }
    })();
    return () => {
      cancelled = true;
      editorRef.current = null;
      if (editorInstance) void editorInstance.destroy();
    };
  }, [sourceMode, syncStyleFromCtx, syncStyleFromSelection]);

  // Source mode edits go straight to onChange; keep the last value in sync so
  // switching back to WYSIWYG mounts with the edited Markdown.
  useEffect(() => {
    if (sourceMode) lastValueRef.current = value;
  }, [sourceMode, value]);

  // External value changes (loading another post / source mode edits) replace the document.
  useEffect(() => {
    if (!ready || sourceMode) return;
    if (value === lastValueRef.current) return;
    lastValueRef.current = value;
    runAction(replaceAll(value, true) as never);
  }, [value, ready, sourceMode, runAction]);

  useEffect(() => {
    const host = rootRef.current;
    if (!host || sourceMode || !onUpload) return;
    const onFiles = (files: FileList | null | undefined, event: Event) => {
      const images = files ? [...files].filter((file) => file.type.startsWith("image/")) : [];
      if (images.length === 0) return;
      event.preventDefault();
      void uploadFiles(images);
    };
    const onPaste = (event: ClipboardEvent) => onFiles(event.clipboardData?.files, event);
    const onDrop = (event: DragEvent) => onFiles(event.dataTransfer?.files, event);
    const onDblClick = (event: MouseEvent) => {
      const target = (event.target as HTMLElement | null)?.closest?.("[data-colophon-math]") as HTMLElement | null;
      if (!target || !editorRef.current) return;
      const type = target.dataset.colophonMath === "block" ? "block" : "inline";
      const current = target.dataset.value ?? "";
      let position: number | null = null;
      editorRef.current.action(((ctx: any) => {
        const view = ctx.get(editorViewCtx);
        view.state.doc.descendants((node: any, pos: number) => {
          if (position !== null) return false;
          if ((type === "inline" && node.type.name === "math_inline") || (type === "block" && node.type.name === "math_block")) {
            if (view.nodeDOM(pos) === target) position = pos;
          }
          return true;
        });
      }) as never);
      setMathType(type);
      setMathLatex(current);
      setEditingMathPos(position);
      setPanel("math");
      event.preventDefault();
    };
    host.addEventListener("paste", onPaste, true);
    host.addEventListener("drop", onDrop, true);
    host.addEventListener("dblclick", onDblClick);
    return () => {
      host.removeEventListener("paste", onPaste, true);
      host.removeEventListener("drop", onDrop, true);
      host.removeEventListener("dblclick", onDblClick);
    };
  }, [sourceMode, onUpload, uploadFiles]);

  const closePanel = () => {
    setPanel("none");
    setEditingMathPos(null);
  };

  const openPanel = (next: Panel, trigger?: HTMLElement) => {
    panelTriggerRef.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setEditingMathPos(null);
    setPanel((current) => (current === next ? "none" : next));
  };

  useEffect(() => {
    if (panel === "none") return;
    const host = rootRef.current?.closest(".wys-field");
    const node = host?.querySelector<HTMLElement>("[data-wys-panel]");
    if (!node) return;
    node.setAttribute("role", "dialog");
    node.setAttribute("aria-label", t("editor.toolbar"));
    const focusables = () => [...node.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [href], [tabindex]:not([tabindex='-1'])")];
    (focusables()[0] ?? node).focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closePanel();
        panelTriggerRef.current?.focus?.();
        return;
      }
      if (event.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) return;
      if (event.shiftKey && document.activeElement === list[0]) {
        event.preventDefault();
        list[list.length - 1]!.focus();
      } else if (!event.shiftKey && document.activeElement === list[list.length - 1]) {
        event.preventDefault();
        list[0]!.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (node.contains(target) || (target instanceof Element && target.closest(".md-toolbar"))) return;
      closePanel();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer, true);
    };
  }, [panel]);

  useEffect(() => {
    const host = rootRef.current;
    if (!host) return;
    const apply = () => {
      const editable = host.querySelector<HTMLElement>(".ProseMirror");
      if (!editable) return;
      editable.setAttribute("role", "textbox");
      editable.setAttribute("aria-multiline", "true");
      editable.setAttribute("aria-label", t("editor.body"));
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(host, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [sourceMode, ready]);

  const confirmAlt = (alt: string) => {
    const [path, ...rest] = altQueue;
    if (!path) return;
    insertMarkdown(imageMarkdown(path, alt), true);
    setAltQueue(rest);
    setAltValue("");
  };

  const submitVideo = () => {
    const url = videoUrl.trim();
    if (!/^https?:\/\//i.test(url)) return;
    insertBlockMarkdown(`::video{src="${url.replace(/}/g, "%7D").replace(/"/g, "%22")}"}\n`);
    setVideoUrl("");
    closePanel();
  };

  const submitGithub = () => {
    const clean = repo.trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\/+$/, "");
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(clean)) return;
    insertBlockMarkdown(`::github{repo="${clean}"}\n`);
    setRepo("");
    closePanel();
  };

  const runTable = (fn: (state: any, dispatch: any) => boolean) => {
    runAction(((ctx: any) => {
      const view = ctx.get(editorViewCtx);
      if (!isInTable(view.state)) return;
      fn(view.state, view.dispatch);
      view.focus();
    }) as never);
  };

  const setColumnAlign = (alignment: "left" | "center" | "right") => {
    runAction(((ctx: any) => {
      const view = ctx.get(editorViewCtx);
      const { state } = view;
      if (!isInTable(state)) return;
      const { $from } = state.selection;
      let cellDepth = -1;
      for (let depth = $from.depth; depth > 0; depth -= 1) {
        const name = $from.node(depth).type.name;
        if (name === "table_cell" || name === "table_header") {
          cellDepth = depth;
          break;
        }
      }
      if (cellDepth < 0) return;
      let tableDepth = -1;
      for (let depth = cellDepth - 1; depth > 0; depth -= 1) {
        if ($from.node(depth).type.name === "table") {
          tableDepth = depth;
          break;
        }
      }
      if (tableDepth < 0) return;
      const columnIndex = $from.index(cellDepth - 1);
      const tableNode = $from.node(tableDepth);
      const tablePos = $from.before(tableDepth);
      const updates: Array<{ pos: number; attrs: Record<string, unknown> }> = [];
      let rowPos = tablePos + 1;
      for (let rowIndex = 0; rowIndex < tableNode.childCount; rowIndex += 1) {
        const row = tableNode.child(rowIndex);
        let cellPos = rowPos + 1;
        for (let colIndex = 0; colIndex < row.childCount; colIndex += 1) {
          const cell = row.child(colIndex);
          if (colIndex === columnIndex) {
            updates.push({ pos: cellPos, attrs: { ...cell.attrs, alignment } });
          }
          cellPos += cell.nodeSize;
        }
        rowPos += row.nodeSize;
      }
      if (updates.length === 0) return;
      const tr = state.tr;
      for (const update of updates) tr.setNodeMarkup(update.pos, undefined, update.attrs);
      view.dispatch(tr);
      view.focus();
    }) as never);
  };

  const submitAdmonition = () => {
    const title = admonitionTitle.trim().replace(/[\[\]\r\n]+/g, " ");
    const body = admonitionBody.trim().replace(/:::/g, "：：：") || (zh ? "在这里写内容" : "Write something here");
    insertBlockMarkdown(`:::${admonitionKind}${title ? `[${title}]` : ""}\n${body}\n:::\n`);
    setAdmonitionTitle("");
    setAdmonitionBody("");
    closePanel();
  };

  const submitMath = () => {
    const latex = mathLatex.trim();
    if (!latex) return;
    if (editingMathPos !== null) {
      runAction(((ctx: any) => {
        const view = ctx.get(editorViewCtx);
        const pos = editingMathPos;
        const node = view.state.doc.nodeAt(pos);
        if (!node) return;
        view.dispatch(view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, value: latex }));
        view.focus();
      }) as never);
    } else if (mathType === "inline") {
      insertMarkdown(`$${latex}$`, true);
    } else {
      insertBlockMarkdown(`$$\n${latex}\n$$\n`);
    }
    setMathLatex("");
    closePanel();
  };

  const submitLink = () => {
    const url = safeLinkHref(linkUrl);
    if (!url) return;
    const text = linkText.trim();
    runAction(((ctx: any) => {
      const view = ctx.get(editorViewCtx);
      const linkType = view.state.schema.marks.link;
      if (!linkType) return;
      const { state } = view;
      const { from, to, empty } = state.selection;
      const mark = linkType.create({ href: url, title: null });
      const tr = state.tr;
      if (empty) {
        const label = text || url;
        tr.replaceSelectionWith(state.schema.text(label, [mark]), false);
      } else if (text) {
        tr.replaceWith(from, to, state.schema.text(text, [mark]));
      } else {
        tr.addMark(from, to, mark);
      }
      view.dispatch(tr);
      view.focus();
    }) as never);
    setLinkUrl("");
    setLinkText("");
    closePanel();
  };

  const flushMarkdown = useCallback(() => {
    runAction(((ctx: any) => {
      try {
        const markdown = getMarkdown()(ctx);
        if (typeof markdown === "string" && markdown !== lastValueRef.current) {
          lastValueRef.current = markdown;
          onChangeRef.current(markdown);
        }
      } catch {
        // Editor not ready yet; parent already has the latest value.
      }
    }) as never);
  }, [runAction]);

  const enterSourceMode = () => {
    flushMarkdown();
    setSourceMode(true);
  };

  const sourceUpload = onUpload
    ? (file: File) => (uploadContext ? onUpload(file, uploadContext) : onUpload(file))
    : undefined;

  if (sourceMode) {
    return (
      <div className="wys-field">
        <div className="md-toolbar">
          <span className="wys-mode-label">{t("editor.sourceMode")}</span>
          <span className="grow" />
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              flushMarkdown();
              setSourceMode(false);
            }}
          >
            {t("editor.backToWysiwyg")}
          </button>
        </div>
        <Suspense fallback={<div className="md-loading">{t("editor.loadingEditor")}</div>}>
          <LazySourceEditor value={value} onChange={onChange} onUpload={sourceUpload} placeholder={placeholder} hideMarkers={false} />
        </Suspense>
      </div>
    );
  }

  return (
    <div className={`wys-field ${ready ? "is-ready" : ""}`}>
      <div className="md-toolbar wys-toolbar" role="toolbar" aria-label={t("editor.toolbar")}>
        <div className="md-tool-group">
          <select
            className="select wys-style-select"
            aria-label={t("editor.style")}
            title={t("editor.style")}
            value={styleLevel}
            onChange={(event) => {
              setStyleLevel(event.target.value);
              setStyle(Number(event.target.value));
            }}
          >
            <option value="0">{t("editor.paragraph")}</option>
            <option value="1">{t("editor.h1")}</option>
            <option value="2">{t("editor.h2")}</option>
            <option value="3">{t("editor.h3")}</option>
          </select>
        </div>
        <span className="md-tool-sep" aria-hidden="true" />
        <div className="md-tool-group">
          {[
            ["bold", "editor.bold", () => runCommand(toggleStrongCommand)],
            ["italic", "editor.italic", () => runCommand(toggleEmphasisCommand)],
            ["strike", "editor.strike", () => runCommand(toggleStrikethroughCommand)],
            ["underline", "editor.underline", () => toggleMark("colophonUnderline")],
            ["highlight", "editor.highlight", () => toggleMark("colophonHighlight")],
            ["spoiler", "editor.spoiler", () => toggleMark("colophonSpoiler")],
          ].map(([key, label, action]) => (
            <button
              key={key as string}
              type="button"
              className="md-tool"
              title={t(label as never)}
              aria-label={t(label as never)}
              aria-pressed={Boolean(activeMarks[key as string])}
              data-tip={t(label as never)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={action as () => void}
            >
              {icon(key as string)}
            </button>
          ))}
          <button
            type="button"
            className={`md-tool ${panel === "color" ? "is-on" : ""}`}
            title={t("editor.color")}
            aria-label={t("editor.color")}
            data-tip={t("editor.color")}
            aria-expanded={panel === "color"}
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => openPanel("color", event.currentTarget)}
          >
            {icon("color")}
          </button>
          <button
            type="button"
            className={`md-tool ${panel === "font" ? "is-on" : ""}`}
            title={t("editor.fontSize")}
            aria-label={t("editor.fontSize")}
            data-tip={t("editor.fontSize")}
            aria-expanded={panel === "font"}
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => openPanel("font", event.currentTarget)}
          >
            {icon("font")}
          </button>
        </div>
        <span className="md-tool-sep" aria-hidden="true" />
        <div className="md-tool-group">
          {[
            ["bullet", "editor.list", () => runCommand(toggleBulletListCommand)],
            ["ordered", "editor.ordered", () => runCommand(toggleOrderedListCommand)],
            ["task", "editor.task", () => runCommand(toggleTaskListCommand)],
            ["quote", "editor.quote", () => runCommand(toggleBlockquoteCommand)],
            ["code", "editor.codeBlock", () => runCommand(createCodeBlockCommand)],
            ["hr", "editor.hr", () => runCommand(insertHrCommand)],
          ].map(([key, label, action]) => (
            <button
              key={key as string}
              type="button"
              className="md-tool"
              title={t(label as never)}
              aria-label={t(label as never)}
              data-tip={t(label as never)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={action as () => void}
            >
              {icon(key as string)}
            </button>
          ))}
          <button
            type="button"
            className={`md-tool ${panel === "table" ? "is-on" : ""}`}
            title={t("editor.table")}
            aria-label={t("editor.table")}
            data-tip={t("editor.table")}
            aria-expanded={panel === "table"}
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => openPanel("table", event.currentTarget)}
          >
            {icon("table")}
          </button>
        </div>
        <span className="md-tool-sep" aria-hidden="true" />
        <div className="md-tool-group">
          <button
            type="button"
            className="md-tool"
            title={t("editor.image")}
            aria-label={t("editor.image")}
            data-tip={t("editor.image")}
            disabled={!onUpload}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => fileRef.current?.click()}
          >
            {icon("image")}
          </button>
          {[
            ["video", "editor.video", "panel"],
            ["admonition", "editor.admonition", "panel"],
            ["github", "editor.githubCard", "panel"],
            ["math", "editor.math", "panel"],
            ["link", "editor.link", "panel"],
          ].map(([key, label]) => (
            <button
              key={key as string}
              type="button"
              className={`md-tool ${panel === (key as Panel) ? "is-on" : ""}`}
              title={t(label as never)}
              aria-label={t(label as never)}
              data-tip={t(label as never)}
              aria-expanded={panel === key}
              onMouseDown={(event) => event.preventDefault()}
              onClick={(event) => openPanel(key as Panel, event.currentTarget)}
            >
              {icon(key as string)}
            </button>
          ))}
        </div>
        <span className="grow" />
        <button
          type="button"
          className="md-tool"
          title={t("editor.sourceModeBtn")}
          aria-label={t("editor.sourceModeBtn")}
          data-tip={t("editor.sourceModeBtn")}
          onMouseDown={(event) => event.preventDefault()}
          onClick={enterSourceMode}
        >
          {icon("source")}
        </button>
      </div>

      <input autoComplete="off" name="wysiwygeditor-field-0"
        ref={fileRef}
        type="file"
        className="sr-only"
        accept="image/png,image/jpeg,image/gif,image/webp,image/avif"
        multiple
        onChange={(event) => {
          const files = event.target.files ? [...event.target.files] : [];
          event.target.value = "";
          void uploadFiles(files);
        }}
      />

      {altQueue.length > 0 && (
        <div className="md-panel md-panel-form wys-alt-panel" role="dialog" aria-labelledby="wys-alt-label">
          <label id="wys-alt-label" className="md-panel-title" htmlFor="wys-alt-input">
            {t("editor.altPrompt")}
          </label>
          <div className="md-panel-row">
            <input name="wys-alt-input"
              id="wys-alt-input"
              className="input md-panel-input"
              placeholder={t("editor.altPlaceholder")}
              autoComplete="off"
              autoFocus
              value={altValue}
              onChange={(event) => setAltValue(event.target.value)}
              onKeyDown={(event) => {
                if (isImeComposing(event)) return;
                if (event.key === "Enter") {
                  event.preventDefault();
                  confirmAlt(altValue);
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  confirmAlt("");
                }
              }}
            />
            <button type="button" className="btn btn-sm" onClick={() => confirmAlt("")}>
              {t("editor.altSkip")}
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => confirmAlt(altValue)}>
              {t("editor.altConfirm")}
            </button>
          </div>
        </div>
      )}

      {panel === "color" && (
        <div className="md-panel" data-wys-panel>
          <span className="md-panel-title">{t("editor.color")}</span>
          <div className="md-swatches">
            {COLORS.map((color) => (
              <button
                key={color}
                type="button"
                className="md-swatch"
                style={{ background: color }}
                aria-label={`${t("editor.color")} ${color}`}
                title={color}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setMark("colophonColor", { color });
                  closePanel();
                }}
              />
            ))}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                clearMark("colophonColor");
                closePanel();
              }}
            >
              {t("editor.clearFormat")}
            </button>
          </div>
        </div>
      )}

      {panel === "font" && (
        <div className="md-panel" data-wys-panel>
          <span className="md-panel-title">{t("editor.fontSize")}</span>
          <div className="md-swatches">
            {FONT_SIZES.map((size) => (
              <button
                key={size}
                type="button"
                className="md-panel-item"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setMark("colophonFontSize", { size });
                  closePanel();
                }}
              >
                {size.replace("px", "")}
              </button>
            ))}
          </div>
        </div>
      )}

      {panel === "video" && (
        <div className="md-panel md-panel-form" data-wys-panel>
          <span className="md-panel-title">{t("editor.videoLink")}</span>
          <div className="md-panel-row">
            <input autoComplete="off" name="wysiwygeditor-field-2"
              className="input md-panel-input"
              aria-label={t("editor.videoLink")}
              placeholder={t("editor.videoPlaceholder")}
              autoFocus
              value={videoUrl}
              onChange={(event) => setVideoUrl(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && !isImeComposing(event) && submitVideo()}
            />
            <button type="button" className="btn btn-sm btn-primary" disabled={!/^https?:\/\//i.test(videoUrl.trim())} onClick={submitVideo}>
              {t("editor.insert")}
            </button>
            <button type="button" className="btn btn-sm" onClick={closePanel}>
              {t("editor.cancel")}
            </button>
          </div>
          <span className="hint">{t("editor.videoHint")}</span>
        </div>
      )}

      {panel === "github" && (
        <div className="md-panel md-panel-form" data-wys-panel>
          <span className="md-panel-title">{t("editor.githubCard")}</span>
          <div className="md-panel-row">
            <input autoComplete="off" name="owner-repo"
              className="input md-panel-input"
              aria-label={t("editor.githubRepo")}
              placeholder="owner/repo"
              autoFocus
              value={repo}
              onChange={(event) => setRepo(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && !isImeComposing(event) && submitGithub()}
            />
            <button
              type="button"
              className="btn btn-sm btn-primary"
              disabled={!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo.trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\/+$/, ""))}
              onClick={submitGithub}
            >
              {t("editor.insert")}
            </button>
            <button type="button" className="btn btn-sm" onClick={closePanel}>
              {t("editor.cancel")}
            </button>
          </div>
        </div>
      )}

      {panel === "table" && (
        <div className="md-panel md-panel-form" data-wys-panel>
          <span className="md-panel-title">{t("editor.tableTools")}</span>
          <div className="md-panel-row">
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                insertBlockMarkdown(
                  getLocale() === "en"
                    ? "| Column 1 | Column 2 | Column 3 |\n| --- | --- | --- |\n|  |  |  |\n|  |  |  |\n"
                    : "| 列 1 | 列 2 | 列 3 |\n| --- | --- | --- |\n|  |  |  |\n|  |  |  |\n",
                );
                closePanel();
              }}
            >
              {t("editor.tableInsert")}
            </button>
            <button type="button" className="btn btn-sm" onMouseDown={(event) => event.preventDefault()} onClick={() => runTable(addRowAfter)}>
              {t("editor.tableRowBelow")}
            </button>
            <button type="button" className="btn btn-sm" onMouseDown={(event) => event.preventDefault()} onClick={() => runTable(addRowBefore)}>
              {t("editor.tableRowAbove")}
            </button>
            <button type="button" className="btn btn-sm" onMouseDown={(event) => event.preventDefault()} onClick={() => runTable(addColumnAfter)}>
              {t("editor.tableColRight")}
            </button>
            <button type="button" className="btn btn-sm" onMouseDown={(event) => event.preventDefault()} onClick={() => runTable(addColumnBefore)}>
              {t("editor.tableColLeft")}
            </button>
            <button type="button" className="btn btn-sm" onMouseDown={(event) => event.preventDefault()} onClick={() => runTable(deleteRow)}>
              {t("editor.tableDeleteRow")}
            </button>
            <button type="button" className="btn btn-sm" onMouseDown={(event) => event.preventDefault()} onClick={() => runTable(deleteColumn)}>
              {t("editor.tableDeleteCol")}
            </button>
            <button type="button" className="btn btn-sm" onMouseDown={(event) => event.preventDefault()} onClick={() => setColumnAlign("left")}>
              {t("editor.tableAlignLeft")}
            </button>
            <button type="button" className="btn btn-sm" onMouseDown={(event) => event.preventDefault()} onClick={() => setColumnAlign("center")}>
              {t("editor.tableAlignCenter")}
            </button>
            <button type="button" className="btn btn-sm" onMouseDown={(event) => event.preventDefault()} onClick={() => setColumnAlign("right")}>
              {t("editor.tableAlignRight")}
            </button>
            <button type="button" className="btn btn-sm" onClick={closePanel}>
              {t("editor.cancel")}
            </button>
          </div>
          <span className="hint">{t("editor.tableHint")}</span>
        </div>
      )}

      {panel === "admonition" && (
        <div className="md-panel md-panel-form" data-wys-panel>
          <span className="md-panel-title">{t("editor.admonition")}</span>
          <div className="md-panel-row">
            <select className="select" aria-label={t("editor.admonitionType")} value={admonitionKind} onChange={(event) => setAdmonitionKind(event.target.value)}>
              {["note", "tip", "important", "warning", "caution"].map((kind) => (
                <option key={kind} value={kind}>
                  {t(`editor.admonition.${kind}` as never)}
                </option>
              ))}
            </select>
            <input autoComplete="off" name="wysiwygeditor-field-4"
              className="input md-panel-input"
              aria-label={t("editor.admonitionTitle")}
              placeholder={t("editor.admonitionTitle")}
              value={admonitionTitle}
              onChange={(event) => setAdmonitionTitle(event.target.value.replace(/[\[\]\r\n]+/g, " "))}
            />
            <input autoComplete="off" name="wysiwygeditor-field-5"
              className="input md-panel-input"
              aria-label={t("editor.admonitionBody")}
              placeholder={t("editor.admonitionBody")}
              value={admonitionBody}
              onChange={(event) => setAdmonitionBody(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && !isImeComposing(event) && submitAdmonition()}
            />
            <button type="button" className="btn btn-sm btn-primary" onClick={submitAdmonition}>
              {t("editor.insert")}
            </button>
            <button type="button" className="btn btn-sm" onClick={closePanel}>
              {t("editor.cancel")}
            </button>
          </div>
        </div>
      )}

      {panel === "math" && (
        <div className="md-panel md-panel-form" data-wys-panel>
          <span className="md-panel-title">{t("editor.math")}</span>
          <div className="md-panel-row">
            <select className="select" aria-label={t("editor.mathType")} value={mathType} onChange={(event) => setMathType(event.target.value as "inline" | "block")}>
              <option value="inline">{t("editor.mathInline")}</option>
              <option value="block">{t("editor.mathBlock")}</option>
            </select>
            <input autoComplete="off" name="e-mc-2"
              className="input md-panel-input mono"
              aria-label={t("editor.math")}
              placeholder="E = mc^2"
              autoFocus
              value={mathLatex}
              onChange={(event) => setMathLatex(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && !isImeComposing(event) && submitMath()}
            />
            <button type="button" className="btn btn-sm btn-primary" disabled={!mathLatex.trim()} onClick={submitMath}>
              {t("editor.insert")}
            </button>
            <button type="button" className="btn btn-sm" onClick={closePanel}>
              {t("editor.cancel")}
            </button>
          </div>
        </div>
      )}

      {panel === "link" && (
        <div className="md-panel md-panel-form" data-wys-panel>
          <span className="md-panel-title">{t("editor.link")}</span>
          <div className="md-panel-row">
            <input autoComplete="off" name="wysiwygeditor-field-7"
              className="input md-panel-input"
              aria-label={t("editor.linkText")}
              placeholder={t("editor.linkText")}
              value={linkText}
              onChange={(event) => setLinkText(event.target.value)}
            />
            <input autoComplete="off" name="https"
              className="input md-panel-input"
              aria-label={t("editor.link")}
              placeholder="https://…"
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && !isImeComposing(event) && submitLink()}
            />
            <button type="button" className="btn btn-sm btn-primary" disabled={!safeLinkHref(linkUrl)} onClick={submitLink}>
              {t("editor.insert")}
            </button>
            <button type="button" className="btn btn-sm" onClick={closePanel}>
              {t("editor.cancel")}
            </button>
          </div>
        </div>
      )}

      <div className="wys-editor-shell">
        {!ready && !error && (
          <div className="wys-loading">
            {t("editor.loadingEditor")}
            <span className="wys-loading-fallback">{placeholder}</span>
          </div>
        )}
        {error && (
          <div className="md-panel" role="alert">
            {t("editor.loadFailed")}: {error}
          </div>
        )}
        <div
          ref={rootRef}
          className={`wys-root ${ready ? "is-ready" : "is-loading"} ${value.trim() === "" ? "is-empty" : ""}`}
          data-placeholder={placeholder ?? ""}
          aria-label={t("editor.body")}
        />
      </div>
    </div>
  );
}
