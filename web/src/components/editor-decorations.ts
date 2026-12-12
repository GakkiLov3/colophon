import { RangeSetBuilder, type EditorState, type Extension } from "@codemirror/state";
import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from "@codemirror/view";

/**
 * 把 Markdown 的标记藏起来，只留下排版——但文档本身一个字符都没变。
 *
 * 光标落在某个构造里时，那个构造的标记会露出来，否则就没法改。
 * 这不是所见即所得的编辑器：正文永远是 Markdown，这里只改"怎么显示"。
 */

class BulletWidget extends WidgetType {
  toDOM(): HTMLElement {
    const span = document.createElement("span");
    span.className = "cm-md-bullet";
    span.textContent = "•";
    return span;
  }
}

class CheckboxWidget extends WidgetType {
  constructor(readonly checked: boolean) {
    super();
  }
  eq(other: CheckboxWidget): boolean {
    return other.checked === this.checked;
  }
  toDOM(): HTMLElement {
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = this.checked;
    input.disabled = true;
    input.className = "cm-md-checkbox";
    return input;
  }
}

class RuleWidget extends WidgetType {
  toDOM(): HTMLElement {
    const div = document.createElement("div");
    div.className = "cm-md-rule";
    return div;
  }
}

class ImageWidget extends WidgetType {
  constructor(readonly alt: string, readonly src: string) {
    super();
  }
  eq(other: ImageWidget): boolean {
    return other.alt === this.alt && other.src === this.src;
  }
  toDOM(): HTMLElement {
    const span = document.createElement("span");
    span.className = "cm-md-image";
    span.textContent = this.alt ? `🖼 ${this.alt}` : "🖼 图片";
    span.title = this.src;
    return span;
  }
}

const hide = Decoration.replace({});

const bold = Decoration.mark({ class: "cm-md-bold" });
const italic = Decoration.mark({ class: "cm-md-italic" });
const strike = Decoration.mark({ class: "cm-md-strike" });
const underline = Decoration.mark({ class: "cm-md-underline" });
const highlight = Decoration.mark({ class: "cm-md-highlight" });
const inlineCode = Decoration.mark({ class: "cm-md-code" });
const linkText = Decoration.mark({ class: "cm-md-link" });
const coloured = Decoration.mark({ class: "cm-md-coloured" });

const lineClass = (name: string) => Decoration.line({ class: name });

interface Hit {
  from: number;
  to: number;
  deco: Decoration;
}

/** 光标（任何一段选区）碰到这个区间就把它显示成原始文本 */
function touched(state: EditorState, from: number, to: number): boolean {
  return state.selection.ranges.some((range) => range.from <= to && range.to >= from);
}

const INLINE: { pattern: RegExp; build: (match: RegExpExecArray, base: number) => Hit[] }[] = [
  {
    // 图片先于链接匹配，否则 ![]() 会被当成链接
    pattern: /!\[([^\]]*)\]\(([^)\s]*)[^)]*\)/g,
    build: (match, base) => [
      { from: base + match.index, to: base + match.index + match[0].length, deco: Decoration.replace({ widget: new ImageWidget(match[1] ?? "", match[2] ?? "") }) },
    ],
  },
  {
    pattern: /\[([^\]]+)\]\(([^)]*)\)/g,
    build: (match, base) => {
      const start = base + match.index;
      const textStart = start + 1;
      const textEnd = textStart + (match[1] ?? "").length;
      return [
        { from: start, to: textStart, deco: hide },
        { from: textStart, to: textEnd, deco: linkText },
        { from: textEnd, to: start + match[0].length, deco: hide },
      ];
    },
  },
  {
    pattern: /\*\*([^*\n]+)\*\*/g,
    build: (match, base) => {
      const start = base + match.index;
      const end = start + match[0].length;
      return [
        { from: start, to: start + 2, deco: hide },
        { from: start + 2, to: end - 2, deco: bold },
        { from: end - 2, to: end, deco: hide },
      ];
    },
  },
  {
    pattern: /(?<![*\w])\*([^*\n]+)\*(?![*])/g,
    build: (match, base) => {
      const start = base + match.index;
      const end = start + match[0].length;
      return [
        { from: start, to: start + 1, deco: hide },
        { from: start + 1, to: end - 1, deco: italic },
        { from: end - 1, to: end, deco: hide },
      ];
    },
  },
  {
    pattern: /~~([^~\n]+)~~/g,
    build: (match, base) => {
      const start = base + match.index;
      const end = start + match[0].length;
      return [
        { from: start, to: start + 2, deco: hide },
        { from: start + 2, to: end - 2, deco: strike },
        { from: end - 2, to: end, deco: hide },
      ];
    },
  },
  {
    pattern: /`([^`\n]+)`/g,
    build: (match, base) => {
      const start = base + match.index;
      const end = start + match[0].length;
      return [
        { from: start, to: start + 1, deco: hide },
        { from: start + 1, to: end - 1, deco: inlineCode },
        { from: end - 1, to: end, deco: hide },
      ];
    },
  },
  {
    pattern: /<u>([^<\n]*)<\/u>/g,
    build: (match, base) => {
      const start = base + match.index;
      const end = start + match[0].length;
      return [
        { from: start, to: start + 3, deco: hide },
        { from: start + 3, to: end - 4, deco: underline },
        { from: end - 4, to: end, deco: hide },
      ];
    },
  },
  {
    pattern: /<mark>([^<\n]*)<\/mark>/g,
    build: (match, base) => {
      const start = base + match.index;
      const end = start + match[0].length;
      return [
        { from: start, to: start + 6, deco: hide },
        { from: start + 6, to: end - 7, deco: highlight },
        { from: end - 7, to: end, deco: hide },
      ];
    },
  },
  {
    pattern: /<span[^>]*>([^<\n]*)<\/span>/g,
    build: (match, base) => {
      const start = base + match.index;
      const end = start + match[0].length;
      const openEnd = (match[0] ?? "").indexOf(">") + 1;
      return [
        { from: start, to: start + openEnd, deco: hide },
        { from: start + openEnd, to: end - 7, deco: coloured },
        { from: end - 7, to: end, deco: hide },
      ];
    },
  },
];

/** 代码围栏的区间，用来给围栏里的行加底色、并藏掉 ``` 本身 */
function fenceRanges(state: EditorState): { from: number; to: number; open: { from: number; to: number } }[] {
  const ranges: { from: number; to: number; open: { from: number; to: number } }[] = [];
  let current: { start: number; open: { from: number; to: number } } | null = null;
  for (let number = 1; number <= state.doc.lines; number += 1) {
    const line = state.doc.line(number);
    if (!/^\s*```/.test(line.text)) continue;
    if (current) {
      ranges.push({ from: current.start, to: line.to, open: current.open });
      current = null;
    } else {
      current = { start: line.from, open: { from: line.from, to: line.to } };
    }
  }
  return ranges;
}

function buildDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const state = view.state;
  const fences = fenceRanges(state);

  for (const visible of view.visibleRanges) {
    let position = visible.from;
    while (position <= visible.to) {
      const line = state.doc.lineAt(position);
      const text = line.text;
      const hits: Hit[] = [];

      const heading = /^(#{1,6})\s+/.exec(text);
      if (heading) {
        hits.push({ from: line.from, to: line.from, deco: lineClass(`cm-md-h${heading[1]!.length}`) });
        if (!touched(state, line.from, line.from + heading[0].length)) {
          hits.push({ from: line.from, to: line.from + heading[0].length, deco: hide });
        }
      } else if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(text)) {
        hits.push({ from: line.from, to: line.to, deco: Decoration.replace({ widget: new RuleWidget() }) });
      } else {
        const task = /^(\s*)[-*+]\s+\[([ xX])\]\s+/.exec(text);
        const bullet = /^(\s*)[-*+]\s+/.exec(text);
        const ordered = /^(\s*)(\d+)\.\s+/.exec(text);
        const quote = /^(\s*>)\s?/.exec(text);
        if (task) {
          const start = line.from + (task[1] ?? "").length;
          hits.push({ from: line.from, to: line.from, deco: lineClass("cm-md-list") });
          if (!touched(state, start, start + task[0].length)) {
            hits.push({
              from: start,
              to: start + task[0].length,
              deco: Decoration.replace({ widget: new CheckboxWidget((task[2] ?? " ").toLowerCase() === "x") }),
            });
          }
        } else if (bullet) {
          const start = line.from + (bullet[1] ?? "").length;
          hits.push({ from: line.from, to: line.from, deco: lineClass("cm-md-list") });
          if (!touched(state, start, start + bullet[0].length)) {
            hits.push({ from: start, to: start + bullet[0].length, deco: Decoration.replace({ widget: new BulletWidget() }) });
          }
        } else if (ordered) {
          hits.push({ from: line.from, to: line.from, deco: lineClass("cm-md-list") });
        } else if (quote) {
          hits.push({ from: line.from, to: line.from, deco: lineClass("cm-md-quote") });
          // 藏掉 ">" 和它后面的那个空格，从行的第一个字符算起
          const start = line.from + Math.max((quote[1] ?? "").length - 1, 0);
          const end = Math.min(line.from + quote[0].length, line.to);
          if (!touched(state, start, end)) {
            hits.push({ from: start, to: end, deco: hide });
          }
        }
      }

      const inFence = fences.some((fence) => line.from >= fence.from && line.to <= fence.to);
      if (inFence) {
        hits.push({ from: line.from, to: line.from, deco: lineClass("cm-md-fence") });
        const open = fences.find((fence) => fence.open.from === line.from);
        if (open && !touched(state, open.open.from, open.open.to)) {
          hits.push({ from: open.open.from, to: open.open.to, deco: hide });
        }
      }

      if (!inFence) {
        for (const rule of INLINE) {
          rule.pattern.lastIndex = 0;
          for (let match = rule.pattern.exec(text); match; match = rule.pattern.exec(text)) {
            const from = line.from + match.index;
            const to = from + match[0].length;
            if (touched(state, from, to)) continue;
            for (const hit of rule.build(match, line.from)) hits.push(hit);
          }
        }
      }

      hits.sort((a, b) => a.from - b.from || a.to - b.to);
      let last = -1;
      for (const hit of hits) {
        if (hit.from < last) continue;
        if (hit.from === hit.to && hit.deco.spec.class === undefined) continue;
        try {
          builder.add(hit.from, hit.to, hit.deco);
          last = hit.to;
        } catch {
          // 重叠的区间跳过即可，不影响文档
        }
      }

      if (line.to >= visible.to) break;
      position = line.to + 1;
    }
  }

  return builder.finish();
}

class MarkerHider {
  decorations: DecorationSet;
  constructor(view: EditorView) {
    this.decorations = buildDecorations(view);
  }
  update(update: ViewUpdate): void {
    if (update.docChanged || update.selectionSet || update.viewportChanged) {
      this.decorations = buildDecorations(update.view);
    }
  }
}

export const hideMarkersExtension: Extension = ViewPlugin.fromClass(MarkerHider, {
  decorations: (plugin) => plugin.decorations,
});
