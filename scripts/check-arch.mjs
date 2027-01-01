#!/usr/bin/env node
// Architecture guardrails for Colophon. Run via `pnpm verify:arch`.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
const warnings = [];

function walk(dir, exts) {
  const out = [];
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === "dist") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, exts));
    else if (exts.some((e) => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

// Strip comments and string/template literals so prose and regex sources do not trigger false positives.
function stripCommentsAndStrings(source) {
  let out = "";
  let i = 0;
  let state = "code"; // code | line | block | single | double | template
  while (i < source.length) {
    const c = source[i];
    const n = source[i + 1];
    if (state === "code") {
      if (c === "/" && n === "/") { state = "line"; out += "  "; i += 2; continue; }
      if (c === "/" && n === "*") { state = "block"; out += "  "; i += 2; continue; }
      if (c === "'") { state = "single"; out += " "; i++; continue; }
      if (c === '"') { state = "double"; out += " "; i++; continue; }
      if (c === "`") { state = "template"; out += " "; i++; continue; }
      out += c; i++; continue;
    }
    if (state === "line") {
      if (c === "\n") { state = "code"; out += "\n"; } else out += " ";
      i++; continue;
    }
    if (state === "block") {
      if (c === "*" && n === "/") { state = "code"; out += "  "; i += 2; continue; }
      out += c === "\n" ? "\n" : " ";
      i++; continue;
    }
    if (state === "single" || state === "double" || state === "template") {
      const quote = state === "single" ? "'" : state === "double" ? '"' : "`";
      if (c === "\\") { out += "  "; i += 2; continue; }
      if (c === quote) { state = "code"; out += " "; i++; continue; }
      if (quote === "`" && c === "$" && n === "{") {
        // keep template expression contents as code, track simple nesting
        out += "  "; i += 2;
        let depth = 1;
        while (i < source.length && depth > 0) {
          if (source[i] === "{") depth++;
          else if (source[i] === "}") depth--;
          out += depth > 0 ? source[i] : " ";
          i++;
        }
        continue;
      }
      out += c === "\n" ? "\n" : " ";
      i++; continue;
    }
  }
  return out;
}

// 1. core/src must stay runtime-agnostic (no React/DOM/browser storage/env vars).
const coreFiles = walk(join(root, "core/src"), [".ts"]).filter((f) => !/\.(test|spec)\.ts$/.test(f));
for (const file of coreFiles) {
  const rel = relative(root, file);
  const raw = readFileSync(file, "utf8");
  const code = stripCommentsAndStrings(raw);
  if (/from\s+["']react(?:-dom)?(?:\/[^"']*)?["']/.test(raw) || /require\(\s*["']react/.test(raw)) {
    failures.push(`${rel}: core/ must not import React`);
  }
  if (/\bprocess\.env\b|\bimport\.meta\.env\b/.test(code)) {
    failures.push(`${rel}: core/ must not read environment variables`);
  }
  const dom = code.match(/\b(window|document|localStorage|sessionStorage|indexedDB)\s*[.[]|\bnavigator\s*\./);
  if (dom) failures.push(`${rel}: core/ must not use browser DOM/storage API (${dom[0].trim()})`);
}

// 2. web/src must not talk to the GitHub API directly; it only calls core/ or its own Pages Function.
for (const file of walk(join(root, "web/src"), [".ts", ".tsx"])) {
  const rel = relative(root, file);
  const raw = readFileSync(file, "utf8");
  if (/api\.github\.com|api\.githubcopilot\.com/.test(raw)) {
    failures.push(`${rel}: web/ must not call the GitHub API directly (use core/ or /api/*)`);
  }
  if (/from\s+["'](?:@octokit\/|octokit["'])/.test(raw)) {
    failures.push(`${rel}: web/ must not import octokit directly`);
  }
}

// 3. Rule files must stay under the truncation-safe budget (Antigravity truncates at 24 KB).
const agentsFiles = [
  ...["AGENTS.md", "web/AGENTS.md", "mcp/AGENTS.md"].map((p) => join(root, p)),
  ...walk(join(root, "core"), ["AGENTS.md"]),
  ...walk(join(root, "web"), ["AGENTS.md"]),
  ...walk(join(root, "mcp"), ["AGENTS.md"]),
];
const seen = new Set();
for (const file of agentsFiles) {
  if (seen.has(file)) continue;
  seen.add(file);
  let bytes;
  try { bytes = statSync(file).size; } catch { continue; }
  const rel = relative(root, file);
  if (bytes > 20 * 1024) failures.push(`${rel}: ${bytes} bytes exceeds 20 KB red line`);
  else if (bytes > 12 * 1024) {
    if (["AGENTS.md", "web/AGENTS.md", "mcp/AGENTS.md"].includes(rel)) failures.push(`${rel}: ${bytes} bytes exceeds 12 KB limit`);
    else warnings.push(`${rel}: ${bytes} bytes exceeds 12 KB warning line`);
  } else if (bytes > 10 * 1024 && ["AGENTS.md", "web/AGENTS.md", "mcp/AGENTS.md"].includes(rel)) {
    warnings.push(`${rel}: ${bytes} bytes exceeds 10 KB early warning threshold`);
  }
}

for (const w of warnings) console.warn(`warn  ${w}`);
for (const f of failures) console.error(`FAIL  ${f}`);
if (failures.length) {
  console.error(`\ncheck-arch: ${failures.length} failure(s)`);
  process.exit(1);
}
console.log(`check-arch: OK (${coreFiles.length} core files, AGENTS budgets verified)`);
