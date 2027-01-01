/**
 * Colophon WYSIWYG Markdown bridge.
 *
 * Keeps the stored Markdown contract unchanged while giving Milkdown's
 * ProseMirror schema a clean AST:
 * - `:::note[title]` / `> [!NOTE]` -> colophonAdmonition
 * - `::github{repo="..."}` -> colophonGithub
 * - `::video{src="..."}` -> colophonVideo
 * - `:spoiler[...]` -> colophonSpoiler mark
 * - `<u>` / `<mark>` / `<span style="...">` -> underline/highlight/color/font marks
 * - `$...$` / `$$...$$` stay remark-math nodes (math_inline / math_block)
 */

type AnyNode = Record<string, any>;

const ADMONITION_TYPES = new Set(["note", "tip", "important", "warning", "caution"]);
const ALERT_TYPES = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i;

function textOf(node: AnyNode | undefined): string {
  if (!node) return "";
  if (typeof node.value === "string") return node.value;
  if (Array.isArray(node.children)) return node.children.map((child) => textOf(child)).join("");
  return "";
}

function stripLeadingText(children: AnyNode[], length: number): AnyNode[] {
  let remaining = length;
  const out: AnyNode[] = [];
  for (const child of children) {
    if (remaining > 0 && child?.type === "text" && typeof child.value === "string") {
      if (child.value.length <= remaining) {
        remaining -= child.value.length;
        continue;
      }
      const next = child.value.slice(remaining);
      remaining = 0;
      const trimmed = next.replace(/^\r?\n/, "");
      if (trimmed) out.push({ ...child, value: trimmed });
      continue;
    }
    if (remaining > 0 && Array.isArray(child?.children)) {
      const stripped = stripLeadingText(child.children, remaining);
      const consumed = textOf(child).length - textOf({ children: stripped }).length;
      remaining = Math.max(0, remaining - consumed);
      if (stripped.length > 0) out.push({ ...child, children: stripped });
      continue;
    }
    out.push(child);
  }
  while (out.length > 0 && (out[0]?.type === "break" || out[0]?.type === "softbreak")) out.shift();
  if (out[0]?.type === "text" && typeof out[0].value === "string") {
    const value = out[0].value.replace(/^[ \t]*\r?\n\s*/, "");
    if (value) out[0] = { ...out[0], value };
    else out.shift();
  }
  while (out.length > 0 && (out[0]?.type === "break" || out[0]?.type === "softbreak")) out.shift();
  return out;
}

function directiveTitle(node: AnyNode): { title: string; children: AnyNode[] } {
  const children = Array.isArray(node.children) ? [...node.children] : [];
  const first = children[0];
  if (first && first.type === "paragraph" && first.data?.directiveLabel) {
    return { title: textOf(first).trim(), children: children.slice(1) };
  }
  return { title: "", children };
}

function htmlMarkOpening(value: string): { wrappers: Array<{ type: string; attrs?: Record<string, string> }>; closeTag: string } | null {
  const trimmed = value.trim();
  // Only exact supported forms become marks; extra HTML attributes stay verbatim.
  if (/^<u>$/i.test(trimmed)) return { wrappers: [{ type: "colophonUnderline" }], closeTag: "u" };
  if (/^<mark>$/i.test(trimmed)) return { wrappers: [{ type: "colophonHighlight" }], closeTag: "mark" };
  const span = trimmed.match(/^<span\s+style\s*=\s*(?:"([^"]*)"|'([^']*)')\s*>$/i);
  if (!span) return null;
  const style = span[1] ?? span[2] ?? "";
  const props = style
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean);
  if (props.length === 0) return null;
  const recognized: Array<{ type: string; attrs?: Record<string, string> }> = [];
  for (const part of props) {
    const index = part.indexOf(":");
    if (index < 0) return null;
    const name = part.slice(0, index).trim().toLowerCase();
    const val = part.slice(index + 1).trim();
    if (!val) return null;
    if (name === "color") recognized.push({ type: "colophonColor", attrs: { color: val } });
    else if (name === "font-size") recognized.push({ type: "colophonFontSize", attrs: { size: val } });
    else return null;
  }
  return recognized.length > 0 ? { wrappers: recognized, closeTag: "span" } : null;
}

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);

function wrapInlineHtmlMarks(children: AnyNode[]): AnyNode[] {
  const root: AnyNode = { type: "root", children: [] };
  type StackEntry =
    | { kind: "wrapper"; node: AnyNode; closeTag: string; groupId: number }
    | { kind: "pass"; closeTag: string; groupId: number };
  const stack: StackEntry[] = [{ kind: "wrapper", node: root, closeTag: "", groupId: 0 }];
  let groupSeq = 0;
  const currentParent = (): AnyNode => {
    for (let index = stack.length - 1; index >= 0; index -= 1) {
      const entry = stack[index]!;
      if (entry.kind === "wrapper") return entry.node;
    }
    return root;
  };
  for (const child of children) {
    if (!child || typeof child !== "object") continue;
    if (child.type === "html" && typeof child.value === "string") {
      const trimmed = child.value.trim();
      const openTag = trimmed.match(/^<([a-zA-Z][\w-]*)(?:\s[^>]*)?\/?>$/)?.[1]?.toLowerCase();
      const closeTag = trimmed.match(/^<\/([a-zA-Z][\w-]*)>$/)?.[1]?.toLowerCase();
      if (openTag && !closeTag) {
        const opening = htmlMarkOpening(trimmed);
        if (opening) {
          const groupId = ++groupSeq;
          for (const wrapperSpec of opening.wrappers) {
            const wrapper: AnyNode = { type: wrapperSpec.type, ...(wrapperSpec.attrs ?? {}), children: [] };
            currentParent().children.push(wrapper);
            stack.push({ kind: "wrapper", node: wrapper, closeTag: opening.closeTag, groupId });
          }
          continue;
        }
        // Unknown or unsupported HTML stays verbatim, including its matching closing tag.
        currentParent().children.push(child);
        if (!VOID_TAGS.has(openTag) && !trimmed.endsWith("/>")) {
          stack.push({ kind: "pass", closeTag: openTag, groupId: ++groupSeq });
        }
        continue;
      }
      if (closeTag) {
        let found = -1;
        for (let index = stack.length - 1; index > 0; index -= 1) {
          if (stack[index]!.closeTag === closeTag) {
            found = index;
            break;
          }
        }
        if (found > 0) {
          const entry = stack[found]!;
          if (entry.kind === "pass") {
            stack.splice(found, 1);
            currentParent().children.push(child);
            continue;
          }
          // Close the entire wrapper group (color + font-size may share one span tag).
          let groupStart = found;
          while (groupStart > 0) {
            const previous = stack[groupStart - 1]!;
            if (previous.kind === "wrapper" && previous.groupId === entry.groupId) groupStart -= 1;
            else break;
          }
          stack.length = groupStart;
          continue;
        }
        // Stray closing tag: preserve it verbatim.
        currentParent().children.push(child);
        continue;
      }
    }
    if (Array.isArray(child.children)) {
      child.children = wrapInlineHtmlMarks(child.children);
    }
    currentParent().children.push(child);
  }
  return root.children;
}

function transformInline(children: AnyNode[]): AnyNode[] {
  const out: AnyNode[] = [];
  for (const child of children) {
    if (!child || typeof child !== "object") continue;
    if (child.type === "textDirective" && String(child.name || "").toLowerCase() === "spoiler") {
      const innerChildren = Array.isArray(child.children) ? child.children : [];
      if (innerChildren.length === 0) {
        // Unclosed directive (`:spoiler[unclosed`): preserve the text literally.
        out.push({ type: "text", value: ":spoiler" });
        continue;
      }
      out.push({
        type: "colophonSpoiler",
        children: transformInline(innerChildren),
      });
      continue;
    }
    if (child.type === "textDirective") {
      const name = String(child.name || "");
      const inner = transformInline(Array.isArray(child.children) ? child.children : []);
      out.push({ type: "text", value: `:${name}[` }, ...inner, { type: "text", value: "]" });
      continue;
    }
    if (child.type === "leafDirective") {
      const name = String(child.name || "").toLowerCase();
      if (name === "github" || name === "video") {
        out.push(leafDirectiveNode(child));
        continue;
      }
    }
    if (child.type === "html") {
      out.push(child);
      continue;
    }
    if (Array.isArray(child.children)) {
      child.children = transformInline(child.children);
    }
    out.push(child);
  }
  return out;
}

function leafDirectiveNode(node: AnyNode): AnyNode {
  const name = String(node.name || "").toLowerCase();
  const attrs = (node.attributes ?? {}) as Record<string, string>;
  if (name === "github") {
    return { type: "colophonGithub", repo: String(attrs.repo ?? attrs.user ?? "").trim() };
  }
  if (name === "video") {
    return { type: "colophonVideo", src: String(attrs.src ?? attrs.url ?? "").trim() };
  }
  return { type: "text", value: `::${name}{...}` };
}

function transformBlockChildren(children: AnyNode[]): AnyNode[] {
  const out: AnyNode[] = [];
  for (const node of children) {
    if (!node || typeof node !== "object") continue;
    // Stray closing fence left over from ambiguous nested `:::` blocks.
    if (
      node.type === "paragraph" &&
      /^:{3,}$/.test(textOf(node).trim()) &&
      out.length > 0 &&
      out[out.length - 1]?.type === "colophonAdmonition"
    ) {
      continue;
    }
    if (node.type === "containerDirective") {
      const name = String(node.name || "").toLowerCase();
      if (ADMONITION_TYPES.has(name)) {
        const { title, children: body } = directiveTitle(node);
        out.push({
          type: "colophonAdmonition",
          kind: name,
          title,
          children: transformBlockChildren(body),
        });
        continue;
      }
      out.push(...transformBlockChildren(Array.isArray(node.children) ? node.children : []));
      continue;
    }
    if (node.type === "leafDirective") {
      const name = String(node.name || "").toLowerCase();
      if (name === "github" || name === "video") {
        out.push(leafDirectiveNode(node));
      } else {
        out.push({ type: "paragraph", children: [{ type: "text", value: `::${name}{...}` }] });
      }
      continue;
    }
    if (node.type === "blockquote" && Array.isArray(node.children) && node.children.length > 0) {
      const first = node.children[0];
      if (first?.type === "paragraph") {
        const raw = textOf(first);
        const alert = raw.match(ALERT_TYPES);
        if (alert) {
          const stripped = stripLeadingText(first.children ?? [], alert[0].length);
          const body = [...node.children];
          if (stripped.length > 0) body[0] = { ...first, children: stripped };
          else body.shift();
          out.push({
            type: "colophonAdmonition",
            kind: alert[1]!.toLowerCase(),
            title: "",
            children: transformBlockChildren(body),
          });
          continue;
        }
      }
    }
    if (Array.isArray(node.children)) {
      if (
        node.type === "paragraph" ||
        node.type === "heading" ||
        node.type === "tableCell" ||
        node.type === "emphasis" ||
        node.type === "strong" ||
        node.type === "delete" ||
        node.type === "link"
      ) {
        const transformed = transformInline(node.children);
        node.children =
          node.type === "paragraph" || node.type === "heading" || node.type === "tableCell"
            ? wrapInlineHtmlMarks(transformed)
            : transformed;
      } else if (node.type !== "code" && node.type !== "inlineCode" && node.type !== "html") {
        node.children = transformBlockChildren(node.children);
      }
    }
    out.push(node);
  }
  return out;
}

/** Transform remark-directive/math/gfm mdast into Colophon editor nodes. */
export function colophonEditorRemarkPlugin(this: { data: () => AnyNode }) {
  const data = this.data();
  data.toMarkdownExtensions = data.toMarkdownExtensions ?? [];
  data.toMarkdownExtensions.unshift({ handlers: colophonStringifyHandlers });
  return (tree: AnyNode) => {
    if (Array.isArray(tree.children)) tree.children = transformBlockChildren(tree.children);
  };
}

function escapeDirectiveAttr(value: unknown): string {
  return String(value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/[\r\n]/g, " ")
    .replace(/}/g, "%7D");
}

function containerFlow(node: AnyNode, state: AnyNode, info: AnyNode): string {
  const value = state.containerFlow(node, info);
  return String(value ?? "").trimEnd();
}

function containerPhrasing(node: AnyNode, state: AnyNode, info: AnyNode): string {
  return String(state.containerPhrasing(node, info) ?? "");
}

/**
 * remark-stringify handlers for custom mdast nodes emitted by the Milkdown
 * serializer. Register via `data.toMarkdownExtensions`.
 */
export const colophonStringifyHandlers: Record<string, (node: AnyNode, parent: AnyNode, state: AnyNode, info: AnyNode) => string> = {
  colophonAdmonition(node, _parent, state, info) {
    const kind = String(node.kind || "note").toLowerCase();
    const title = String(node.title || "").trim().replace(/\]/g, "\\]").replace(/[\r\n]+/g, " ");
    const header = `:::${kind}${title ? `[${title}]` : ""}`;
    const body = containerFlow(node, state, info);
    return `${header}\n${body}\n:::`;
  },
  colophonGithub(node) {
    return `::github{repo="${escapeDirectiveAttr(node.repo)}"}`;
  },
  colophonVideo(node) {
    return `::video{src="${escapeDirectiveAttr(node.src)}"}`;
  },
  colophonSpoiler(node, _parent, state, info) {
    return `:spoiler[${containerPhrasing(node, state, info)}]`;
  },
  colophonUnderline(node, _parent, state, info) {
    return `<u>${containerPhrasing(node, state, info)}</u>`;
  },
  colophonHighlight(node, _parent, state, info) {
    return `<mark>${containerPhrasing(node, state, info)}</mark>`;
  },
  colophonColor(node, _parent, state, info) {
    const raw = String(node.color ?? "").trim();
    const safe = /^(?:#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)|hsla?\(\s*\d{1,3}(?:deg)?\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)|[a-z]{3,20})$/i.test(raw)
      ? raw
      : "#c0392b";
    return `<span style="color:${safe}">${containerPhrasing(node, state, info)}</span>`;
  },
  colophonFontSize(node, _parent, state, info) {
    const raw = String(node.size ?? "").trim();
    const safe = /^(?:\d{1,3}(?:\.\d{1,2})?(?:px|rem|em|%)|xx-small|x-small|small|medium|large|x-large|xx-large|smaller|larger)$/i.test(raw)
      ? raw
      : "20px";
    return `<span style="font-size:${safe}">${containerPhrasing(node, state, info)}</span>`;
  },
};
