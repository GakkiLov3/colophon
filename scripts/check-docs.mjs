#!/usr/bin/env node
// Documentation & repository hygiene guardrails. Run via `pnpm verify:arch`.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

function trackedFiles() {
  const out = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" });
  return out.split("\0").filter(Boolean);
}

function stripFencedCode(md) {
  return md.replace(/^```[\s\S]*?^```/gm, "");
}

const files = trackedFiles();
const mdFiles = files.filter((file) => file.endsWith(".md"));

// 1. No binary images tracked under docs/
for (const file of files) {
  if (file.startsWith("docs/") && /\.(png|jpe?g|gif|webp|avif)$/i.test(file)) {
    failures.push(`${file}: binary images must not be tracked under docs/`);
  }
}

// 2. Check markdown links, personal paths, machine paths, and broken PLAN § references
const LINK_RE = /\[[^\]]+\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
for (const rel of mdFiles) {
  const abs = path.join(root, rel);
  if (!existsSync(abs)) continue;
  const raw = readFileSync(abs, "utf8");
  const text = stripFencedCode(raw);

  // Relative link existence & no root-relative /privacy/ /terms/ links that 404 on GitHub
  for (const match of text.matchAll(LINK_RE)) {
    const href = match[1] ?? "";
    if (!href || /^(?:https?:|mailto:|#)/i.test(href)) continue;
    if (href === "/privacy/" || href === "/terms/" || href.startsWith("/privacy#") || href.startsWith("/terms#")) {
      failures.push(`${rel}: root-relative link (${href}) 404s on GitHub; use full https://colophonapp.pages.dev${href}`);
      continue;
    }
    if (href.startsWith("/")) continue;
    const clean = href.split("#")[0]?.split("?")[0] ?? "";
    if (!clean) continue;
    const target = path.resolve(path.dirname(abs), clean);
    if (!existsSync(target)) {
      failures.push(`${rel}: broken local link (${href})`);
    }
  }

  // Personal home paths and personal toolchain skill paths must never enter tracked docs
  if (/\/Users\/[A-Za-z0-9._-]+/.test(raw) && !/\/Users\/you\b/.test(raw)) {
    failures.push(`${rel}: contains personal /Users/<name> path`);
  }
  if (/~\/\.config\/magpie\//.test(raw)) {
    failures.push(`${rel}: contains machine-specific ~/.config/magpie/ path`);
  }
  if (/PLAN\s*§/.test(raw)) {
    failures.push(`${rel}: references local-only PLAN § from a tracked doc`);
  }
}

// 3. No personal /Users/<name> paths in tracked scripts/
for (const rel of files.filter((file) => file.startsWith("scripts/"))) {
  const abs = path.join(root, rel);
  if (!existsSync(abs)) continue;
  const raw = readFileSync(abs, "utf8");
  if (/\/Users\/[A-Za-z0-9._-]+/.test(raw) && !/\/Users\/you\b/.test(raw)) {
    failures.push(`${rel}: contains personal /Users/<name> path`);
  }
}

// 4. Neutral audience wording in public-facing docs & templates
const publicDocs = [
  "README.md",
  "README.zh.md",
  "CONTRIBUTING.md",
  "SECURITY.md",
  "CODE_OF_CONDUCT.md",
  "docs/FAQ.md",
  "web/public/privacy/index.html",
  "web/public/terms/index.html",
  ...files.filter((file) => file.startsWith(".github/ISSUE_TEMPLATE/")),
];
for (const rel of publicDocs) {
  const abs = path.join(root, rel);
  if (!existsSync(abs)) continue;
  const raw = readFileSync(abs, "utf8");
  if (/\bstudent(?:s)?\b/i.test(raw) || /学生/.test(raw)) {
    failures.push(`${rel}: public doc uses persona-locked "student / 学生" wording (use neutral "user / 用户")`);
  }
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`FAIL  ${failure}`);
  console.error(`\ncheck-docs: ${failures.length} failure(s)`);
  process.exit(1);
}
console.log(`check-docs: OK (${mdFiles.length} markdown files, public docs & links verified)`);
