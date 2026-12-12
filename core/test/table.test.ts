import { describe, expect, it } from "vitest";
import {
  addColumn,
  addRow,
  displayWidth,
  emptyTable,
  findTableAt,
  parseTable,
  removeColumn,
  removeRow,
  serializeTable,
  splitRow,
} from "../src/table";

const SAMPLE = ["| 主题 | 支持 |", "| --- | :---: |", "| 标题 | 是 |", "| 公式 | 是 |"];

describe("markdown table", () => {
  it("splits rows with and without outer pipes", () => {
    expect(splitRow("| a | b |")).toEqual(["a", "b"]);
    expect(splitRow("a | b")).toEqual(["a", "b"]);
    expect(splitRow("| a \\| b | c |")).toEqual(["a \\| b", "c"]);
  });

  it("parses header, alignment and rows", () => {
    const model = parseTable(SAMPLE)!;
    expect(model.header).toEqual(["主题", "支持"]);
    expect(model.align).toEqual(["none", "center"]);
    expect(model.rows).toEqual([["标题", "是"], ["公式", "是"]]);
  });

  it("refuses a block without a separator", () => {
    expect(parseTable(["| a | b |", "| c | d |"])).toBeNull();
  });

  it("round-trips without losing cells", () => {
    const text = serializeTable(parseTable(SAMPLE)!);
    expect(parseTable(text.split("\n"))).toEqual(parseTable(SAMPLE));
  });

  it("keeps alignment when serialising", () => {
    const text = serializeTable({ header: ["a", "b"], align: ["left", "right"], rows: [["1", "2"]] });
    expect(text.split("\n")[1]).toContain(":---");
    expect(text.split("\n")[1]).toContain("---:");
  });

  it("finds the table under a cursor line", () => {
    const doc = ["前言", "", ...SAMPLE, "", "后记"].join("\n");
    const found = findTableAt(doc, 5)!;
    expect(found.startLine).toBe(3);
    expect(found.endLine).toBe(6);
    expect(found.model.header).toEqual(["主题", "支持"]);
  });

  it("returns null outside a table", () => {
    expect(findTableAt("只有文字\n\n还是文字", 1)).toBeNull();
  });

  it("adds and removes rows in place", () => {
    const model = parseTable(SAMPLE)!;
    const added = addRow(model, 0, "below");
    expect(added.rows.length).toBe(3);
    expect(added.rows[1]).toEqual(["", ""]);
    expect(removeRow(added, 1).rows).toEqual(model.rows);
  });

  it("ignores a delete when the target is a header or out of range", () => {
    const model = parseTable(SAMPLE)!;
    expect(removeRow(model, -1)).toEqual(model);
    expect(removeRow(model, 9)).toEqual(model);
    expect(removeColumn(model, -1)).toEqual(model);
  });

  it("keeps one row when the last one is removed", () => {
    const model: any = { header: ["a"], align: ["none"], rows: [["1"]] };
    expect(removeRow(model, 0).rows).toEqual([[""]]);
  });

  it("adds and removes columns", () => {
    const model = parseTable(SAMPLE)!;
    const added = addColumn(model, 0, "right");
    expect(added.header.length).toBe(3);
    expect(added.rows[0]!.length).toBe(3);
    expect(removeColumn(added, 1)).toEqual(model);
  });

  it("builds an empty table the editor can start from", () => {
    const model = emptyTable(2, 1);
    const text = serializeTable(model);
    expect(parseTable(text.split("\n"))).toEqual(model);
  });

  it("keeps uneven rows aligned to the header", () => {
    const model = parseTable(["| a | b | c |", "| --- | --- | --- |", "| 1 |"])!;
    expect(model.rows[0]).toEqual(["1", "", ""]);
  });
});

describe("table alignment width", () => {
  it("counts CJK characters as two cells so the source stays aligned", () => {
    const text = serializeTable({
      header: ["主题", "ok"],
      align: ["none", "none"],
      rows: [["标题", "y"]],
    });
    const widths = text.split("\n").map((line) => displayWidth(line));
    expect(new Set(widths).size).toBe(1);
  });
});
