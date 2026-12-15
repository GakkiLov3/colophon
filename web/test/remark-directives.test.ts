import assert from "node:assert/strict";
import test from "node:test";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkStringify from "remark-stringify";
import remarkGfm from "remark-gfm";
import remarkDirective from "remark-directive";
import remarkMath from "remark-math";
import { colophonEditorRemarkPlugin } from "../src/editor/remark-directives.ts";

function createProcessor() {
  return unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkDirective)
    .use(remarkMath)
    .use(colophonEditorRemarkPlugin)
    .use(remarkStringify);
}

const fixture = `# 标题

段落里有 **加粗**、*斜体*、~~删除~~ 和 \`行内代码\`。

:::note[验收说明]
这是提示块，包含 **加粗**。

- 列表一
- 列表二
:::

> [!TIP]
> GitHub 风格提示块。

::github{repo="GakkiLov3/colophon"}

::video{src="https://www.youtube.com/watch?v=jNQXAC9IVRw"}

带刺的 :spoiler[隐藏内容] 和公式：$E = mc^2$。

$$
a^2 + b^2 = c^2
$$

<u>下划线</u> <mark>高亮</mark> <span style="color:#c0392b">红字</span> <span style="font-size:20px">大字</span>

\`\`\`js
const answer = 42;
\`\`\`

| 列 1 | 列 2 |
| --- | --- |
| A | B |
`;

test("remark plugins convert directives/math/html marks into Colophon editor nodes", () => {
  const tree = createProcessor().parse(fixture);
  const processor = createProcessor();
  const transformed = processor.runSync(tree);
  const types = new Set<string>();
  const visit = (node: any) => {
    if (!node || typeof node !== "object") return;
    types.add(node.type);
    for (const child of node.children ?? []) visit(child);
  };
  visit(transformed);
  for (const type of [
    "colophonAdmonition",
    "colophonGithub",
    "colophonVideo",
    "colophonSpoiler",
    "inlineMath",
    "math",
    "colophonUnderline",
    "colophonHighlight",
    "colophonColor",
    "colophonFontSize",
    "table",
  ]) {
    assert.equal(types.has(type), true, `missing transformed node ${type}`);
  }
});

test("stringify emits the stored Markdown contract and survives a reparse", () => {
  const processor = createProcessor();
  const first = String(processor.processSync(fixture));
  assert.match(first, /:::note\[验收说明\]\n/);
  assert.match(first, /::github\{repo="GakkiLov3\/colophon"\}/);
  assert.match(first, /::video\{src="https:\/\/www\.youtube\.com\/watch\?v=jNQXAC9IVRw"\}/);
  assert.match(first, /:spoiler\[隐藏内容\]/);
  assert.match(first, /\$E = mc\^2\$/);
  assert.match(first, /<u>下划线<\/u>/);
  assert.match(first, /<mark>高亮<\/mark>/);
  assert.match(first, /<span style="color:#c0392b">红字<\/span>/);
  assert.match(first, /<span style="font-size:20px">大字<\/span>/);
  assert.match(first, /```js\nconst answer = 42;\n```/);

  const second = String(processor.processSync(first));
  const treeA = processor.runSync(processor.parse(first));
  const treeB = processor.runSync(processor.parse(second));
  const shape = (node: any): any => ({
    type: node.type,
    kind: node.kind,
    title: node.title,
    repo: node.repo,
    src: node.src,
    color: node.color,
    size: node.size,
    value: node.value,
    children: node.children?.map(shape),
  });
  assert.deepEqual(shape(treeA), shape(treeB));
});

test("GitHub alerts become clean admonitions without stray newline entities", () => {
  const processor = createProcessor();
  const output = String(processor.processSync("> [!TIP]\n> GitHub 风格提示块。\n"));
  assert.equal(output, ":::tip\nGitHub 风格提示块。\n:::\n");
  assert.equal(output.includes("&#xA;"), false);
});

test("preserves unknown HTML, combined styles, table-cell marks and stray closing tags", () => {
  const processor = createProcessor();
  const source = [
    `<span class="x">raw</span>`,
    "",
    `<span style="font-weight:bold">unknown style</span>`,
    "",
    `<span style="color:#c0392b; font-size:20px">combined</span> plain`,
    "",
    "| <u>u</u> **b** |",
    "| --- |",
    `| <span class="x">raw</span> |`,
    "",
    "stray </u> </mark> </span> end",
    "",
  ].join("\n");
  const first = String(processor.processSync(source));
  assert.match(first, /<span class="x">raw<\/span>/);
  assert.match(first, /<span style="font-weight:bold">unknown style<\/span>/);
  assert.match(first, /<span style="color:#c0392b">/);
  assert.match(first, /<span style="font-size:20px">combined<\/span><\/span> plain/);
  assert.match(first, /<u>u<\/u>/);
  assert.match(first, /stray <\/u> <\/mark> <\/span> end/);
  assert.equal(String(processor.processSync(first)), first);

  const tableTree = processor.runSync(processor.parse("| <u>u</u> **b** |\n| --- |\n| x |\n")) as any;
  const table = tableTree.children[0];
  const cellTypes = JSON.stringify(table);
  assert.match(cellTypes, /colophonUnderline/);
  assert.match(cellTypes, /"type":"strong"/);
});

test("supported inline HTML tags with extra attributes stay verbatim", () => {
  const processor = createProcessor();
  const source = [
    `<span class="x" style="color:red">a</span>`,
    `<span style="color:red" class="x">b</span>`,
    `<u class="x">under</u>`,
    `<mark id="m">hi</mark>`,
    `<span style='color: blue; font-size: 18px'>both</span>`,
    "",
  ].join("\n");
  const output = String(processor.processSync(source));
  assert.match(output, /<span class="x" style="color:red">a<\/span>/);
  assert.match(output, /<span style="color:red" class="x">b<\/span>/);
  assert.match(output, /<u class="x">under<\/u>/);
  assert.match(output, /<mark id="m">hi<\/mark>/);
  assert.match(output, /<span style="color:blue"><span style="font-size:18px">both<\/span><\/span>/);
  assert.equal(String(processor.processSync(output)), output);
});

test("nested admonitions and unclosed spoiler serialize stably without data corruption", () => {
  const processor = createProcessor();
  const nested = ":::tip[Outer]\nouter text\n:::note[Inner]\ninner text\n:::\n:::\n";
  const nestedOut = String(processor.processSync(nested));
  assert.match(nestedOut, /:::tip\[Outer\]/);
  assert.match(nestedOut, /:::note\[Inner\]/);
  assert.equal(String(processor.processSync(nestedOut)), nestedOut);

  const unclosed = String(processor.processSync(":spoiler[unclosed\n"));
  assert.equal(unclosed.includes("spoiler"), true);
  assert.equal(unclosed.includes("unclosed"), true);
  assert.equal(String(processor.processSync(unclosed)), unclosed);
});

test("escapes attribute characters in video/github directives", () => {
  const processor = createProcessor();
  const markdown = `::video{src="https://example.com/watch?v=1&list=2"}\n\n::github{repo="a/b"}\n`;
  const tree = processor.runSync(processor.parse(markdown));
  const nodes = tree.children as any[];
  assert.equal(nodes[0].type, "colophonVideo");
  assert.equal(nodes[0].src, "https://example.com/watch?v=1&list=2");
  assert.equal(nodes[1].type, "colophonGithub");
  const output = String(processor.stringify(tree));
  assert.match(output, /::video\{src="https:\/\/example\.com\/watch\?v=1&list=2"\}/);
  assert.match(output, /::github\{repo="a\/b"\}/);

  const escaped = String(
    processor.stringify({
      type: "root",
      children: [
        { type: "colophonVideo", src: 'https://example.com/a}b?x="q"' },
        { type: "colophonGithub", repo: 'a/b"c}' },
      ],
    }),
  );
  assert.match(escaped, /a%7Db/);
  assert.match(escaped, /x=\\"q\\"/);
  assert.match(escaped, /repo="a\/b\\"c%7D"/);
});
