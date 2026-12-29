import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  cacheNameFor,
  collectAppEntryAssets,
  isAllowedPrecacheEntry,
  PRECACHE_FORBIDDEN_PATHS,
} from "./sw-policy.mjs";
import { buildServiceWorkerSource, SERVICE_WORKER_VERSION } from "./sw-source.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(process.env.COLOPHON_DIST_DIR || path.join(here, "..", "dist"));
const manifestPath = path.join(distDir, ".vite", "manifest.json");

function fail(message) {
  console.error(`[build-sw] ${message}`);
  process.exit(1);
}

if (!fs.existsSync(manifestPath)) fail(`missing Vite manifest: ${manifestPath}`);
let manifest;
try {
  manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
} catch (err) {
  fail(`cannot parse Vite manifest: ${err instanceof Error ? err.message : String(err)}`);
}

let assetPaths;
try {
  assetPaths = collectAppEntryAssets(manifest, "app/index.html");
} catch (err) {
  fail(err instanceof Error ? err.message : String(err));
}

const precache = new Set([
  "/app/index.html",
  "/manifest.webmanifest",
  "/favicon.ico",
  "/favicon-32.png",
  "/login.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-512.png",
  "/apple-touch-icon.png",
]);

for (const rel of assetPaths) {
  if (rel.includes("..") || rel.startsWith("/") || rel.includes("\\")) fail(`unsafe manifest asset: ${rel}`);
  precache.add(`/${rel}`);
}

// 收集 app 入口 HTML 与 CSS 实际引用的字体，避免把未引用字体或 landing 资产带进离线壳。
const textSources = ["/app/index.html", ...[...precache].filter((entry) => entry.endsWith(".css"))];
for (const entry of textSources) {
  const file = path.join(distDir, entry.replace(/^\//, ""));
  if (!fs.existsSync(file)) fail(`missing build output: ${entry}`);
  const text = fs.readFileSync(file, "utf8");
  for (const match of text.matchAll(/\/fonts\/[A-Za-z0-9._-]+\.woff2?/g)) {
    precache.add(match[0]);
  }
  // Vite 打包的第三方字体（如 KaTeX）带内容哈希放在 /assets/ 下，现代浏览器只取 woff2。
  if (entry.endsWith(".css")) {
    for (const match of text.matchAll(/\/assets\/[A-Za-z0-9._-]+\.woff2/g)) {
      precache.add(match[0]);
    }
  }
}

const entries = [...precache].sort();
if (entries.length === 0) fail("empty precache list");
for (const entry of entries) {
  if (!isAllowedPrecacheEntry(entry)) fail(`forbidden precache entry: ${entry}`);
  const file = path.join(distDir, entry.replace(/^\//, ""));
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) fail(`precache file missing: ${entry}`);
  if (entry !== "/app/index.html" && entry.endsWith(".html")) fail(`unexpected HTML in precache: ${entry}`);
}

const hash = createHash("sha256");
hash.update(`sw:${SERVICE_WORKER_VERSION}\0`);
for (const entry of entries) {
  hash.update(entry);
  hash.update("\0");
  hash.update(fs.readFileSync(path.join(distDir, entry.replace(/^\//, ""))));
  hash.update("\0");
}
const buildHash = hash.digest("hex").slice(0, 12);
const cacheName = cacheNameFor(buildHash);

const sw = buildServiceWorkerSource({ cacheName, entries });

if (PRECACHE_FORBIDDEN_PATHS.some((pattern) => entries.some((entry) => pattern.test(entry)))) {
  fail("precache contains forbidden path");
}
if (/\b(?:importScripts|eval|new\s+Function)\s*\(/.test(sw)) {
  fail("service worker contains forbidden dynamic code");
}
const outFile = path.join(distDir, "app", "sw.js");
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, sw, "utf8");

const totalBytes = entries.reduce((sum, entry) => sum + fs.statSync(path.join(distDir, entry.replace(/^\//, ""))).size, 0);
console.log(`[build-sw] ${entries.length} files, ${(totalBytes / 1024).toFixed(1)} KiB, cache ${cacheName}`);
if (totalBytes > 6 * 1024 * 1024) {
  console.warn("[build-sw] precache exceeds 6 MiB; inspect entries before shipping");
}
