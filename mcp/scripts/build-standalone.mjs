// 构建可单独下载运行的 Colophon MCP 单文件服务器。
// 用法：node scripts/build-standalone.mjs [输出路径]
import { build } from "esbuild";
import { chmod, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
// 省略输出路径时固定写到 mcp/dist/，不随调用者 cwd 漂移；显式路径（如 Web 构建）仍相对 cwd。
const arg = process.argv[2];
const outfile = arg ? resolve(process.cwd(), arg) : resolve(here, "../dist/colophon-mcp.mjs");
await mkdir(dirname(outfile), { recursive: true });
await build({
  entryPoints: [resolve(here, "../src/index.ts")],
  bundle: true,
  platform: "node",
  target: "node20",
  format: "esm",
  minify: true,
  legalComments: "eof",
  outfile,
  banner: {
    js: "import { createRequire as __colophonCreateRequire } from 'node:module'; const require = __colophonCreateRequire(import.meta.url);",
  },
});
await chmod(outfile, 0o755);
console.log(`standalone: ${outfile}`);
