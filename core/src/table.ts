/**
 * Markdown 表格的解析与重写。
 *
 * 只做 GFM 管道表格（`| a | b |` + `| --- | --- |`），因为这是主题实际渲染的那种。
 * 这里是纯函数，供应用里的表格编辑器和将来的 MCP 复用。
 */

export type ColumnAlign = "none" | "left" | "center" | "right";

export interface TableModel {
  header: string[];
  align: ColumnAlign[];
  rows: string[][];
}

const SEPARATOR = /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/;

/** 一行是否像表格行（有管道、不是分隔行也行，分隔行单独判断） */
export function looksLikeRow(line: string): boolean {
  return line.includes("|") && line.trim() !== "";
}

export function isSeparatorRow(line: string): boolean {
  return SEPARATOR.test(line);
}

/** 从一段文本里拆出行；允许首尾没有管道，允许把 `\|` 当作转义的管道 */
export function splitRow(line: string): string[] {
  let text = line.trim();
  if (text.startsWith("|")) text = text.slice(1);
  if (text.endsWith("|") && !text.endsWith("\\|")) text = text.slice(0, -1);
  const cells: string[] = [];
  let current = "";
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === "\\" && text[index + 1] === "|") {
      current += "\\|";
      index += 1;
      continue;
    }
    if (char === "|") {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  cells.push(current.trim());
  return cells;
}

function parseAlign(cell: string): ColumnAlign {
  const left = cell.startsWith(":");
  const right = cell.endsWith(":");
  if (left && right) return "center";
  if (left) return "left";
  if (right) return "right";
  return "none";
}

/** `lines` 必须是完整的表格行（第一行是表头，第二行是分隔行） */
export function parseTable(lines: string[]): TableModel | null {
  if (lines.length < 2) return null;
  if (!looksLikeRow(lines[0] ?? "") || !isSeparatorRow(lines[1] ?? "")) return null;
  const header = splitRow(lines[0]!);
  const align = splitRow(lines[1]!).map(parseAlign);
  while (align.length < header.length) align.push("none");
  const rows = lines.slice(2).map((line) => {
    const cells = splitRow(line);
    while (cells.length < header.length) cells.push("");
    return cells.slice(0, header.length);
  });
  return { header, align: align.slice(0, header.length), rows };
}

/** 分隔行的长度要和列宽一致，否则源码里的表格会歪 */
const alignToken = (align: ColumnAlign, width: number): string => {
  const dashes = Math.max(1, width - (align === "center" ? 2 : align === "none" ? 0 : 1));
  if (align === "left") return `:${"-".repeat(Math.max(1, dashes))}`;
  if (align === "right") return `${"-".repeat(Math.max(1, dashes))}:`;
  if (align === "center") return `:${"-".repeat(Math.max(1, dashes))}:`;
  return "-".repeat(width);
};

/** 中文占两格，排版对齐要按显示宽度算，否则源码里的表格会歪 */
export function displayWidth(text: string): number {
  let width = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    width += code > 0x2e80 && code < 0xa4d0 ? 2 : code > 0x1100 && code < 0x115f ? 2 : 1;
  }
  return width;
}

export function serializeTable(model: TableModel): string {
  const columns = Math.max(model.header.length, 1);
  const width = (index: number) =>
    Math.max(
      4,
      displayWidth(model.header[index] ?? ""),
      ...model.rows.map((row) => displayWidth(row[index] ?? "")),
    );
  const pad = (cell: string, index: number) => (cell ?? "") + " ".repeat(Math.max(0, width(index) - displayWidth(cell ?? "")));
  const line = (cells: string[]) => `| ${Array.from({ length: columns }, (_, i) => pad(cells[i] ?? "", i)).join(" | ")} |`;
  const separator = `| ${Array.from({ length: columns }, (_, i) => alignToken(model.align[i] ?? "none", width(i))).join(" | ")} |`;
  return [line(model.header), separator, ...model.rows.map(line)].join("\n");
}

/** 在文本里找到第 line 行（从 1 开始）所属的表格，返回行号区间与模型 */
export function findTableAt(text: string, line: number): { startLine: number; endLine: number; model: TableModel } | null {
  const lines = text.split("\n");
  const index = Math.min(Math.max(line - 1, 0), Math.max(lines.length - 1, 0));
  if (!looksLikeRow(lines[index] ?? "")) return null;

  let start = index;
  while (start > 0 && looksLikeRow(lines[start - 1] ?? "")) start -= 1;
  let end = index;
  while (end + 1 < lines.length && looksLikeRow(lines[end + 1] ?? "")) end += 1;

  const block = lines.slice(start, end + 1);
  // 表头必须在块内，且紧跟着分隔行
  for (let offset = 0; offset + 1 < block.length; offset += 1) {
    const model = parseTable(block.slice(offset));
    if (model && (offset === 0 || offset <= index - start)) {
      const startLine = start + offset + 1;
      const endLine = start + block.length;
      return { startLine, endLine, model };
    }
  }
  return null;
}

export function emptyTable(columns = 3, rows = 2): TableModel {
  return {
    header: Array.from({ length: columns }, (_, index) => `列 ${index + 1}`),
    align: Array.from({ length: columns }, () => "none" as ColumnAlign),
    rows: Array.from({ length: rows }, () => Array.from({ length: columns }, () => "")),
  };
}

export function addRow(model: TableModel, at: number, direction: "above" | "below"): TableModel {
  const row = Array.from({ length: model.header.length }, () => "");
  const index = direction === "above" ? Math.max(at, 0) : Math.min(at + 1, model.rows.length);
  const rows = [...model.rows];
  rows.splice(index, 0, row);
  return { ...model, rows };
}

export function removeRow(model: TableModel, at: number): TableModel {
  if (at < 0 || at >= model.rows.length) return model;
  if (model.rows.length <= 1) return { ...model, rows: [Array.from({ length: model.header.length }, () => "")] };
  const rows = model.rows.filter((_, index) => index !== at);
  return { ...model, rows };
}

export function addColumn(model: TableModel, at: number, direction: "left" | "right"): TableModel {
  const index = direction === "left" ? Math.max(at, 0) : Math.min(at + 1, model.header.length);
  const header = [...model.header];
  header.splice(index, 0, `列 ${header.length + 1}`);
  const align = [...model.align];
  align.splice(index, 0, "none");
  const rows = model.rows.map((row) => {
    const next = [...row];
    next.splice(index, 0, "");
    return next;
  });
  return { header, align, rows };
}

export function removeColumn(model: TableModel, at: number): TableModel {
  if (at < 0 || at >= model.header.length) return model;
  if (model.header.length <= 1) return model;
  const header = model.header.filter((_, index) => index !== at);
  const align = model.align.filter((_, index) => index !== at);
  const rows = model.rows.map((row) => row.filter((_, index) => index !== at));
  return { header, align, rows };
}
