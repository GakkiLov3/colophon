// 构建可单独下载运行的 Colophon MCP 单文件服务器。
// 用法：node scripts/build-standalone.mjs [输出路径]
import { build } from "esbuild";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const outfile = resolve(process.cwd(), process.argv[2] ?? "dist/colophon-mcp.mjs");
await mkdir(dirname(outfile), { recursive: true });
await build({
  entryPoints: [resolve(here, "../src/index.ts")],
  bundle: true,
  platform: "node",
  target: "node20",
  format: "esm",
  minify: true,
  legalComments: "none",
  outfile,
  banner: {
    js: "import { createRequire as __colophonCreateRequire } from 'node:module'; const require = __colophonCreateRequire(import.meta.url);",
  },
});
console.log(`standalone: ${outfile}`);
