#!/usr/bin/env node
// Guardrail: PLAN.md and acceptance docs are local-only and must never be tracked on GitHub.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ignore = readFileSync(path.join(root, ".gitignore"), "utf8").split(/\r?\n/).map((line) => line.trim());
const requiredIgnoreEntries = ["PLAN.md", "docs/ACCEPTANCE.md", "docs/acceptance-*"];
for (const entry of requiredIgnoreEntries) {
  if (!ignore.includes(entry)) {
    console.error(`plan-local check: ${entry} must be listed in .gitignore`);
    process.exit(1);
  }
}

function listTracked(patterns) {
  try {
    const out = execFileSync("git", ["ls-files", "--", ...patterns], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return out
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  } catch (error) {
    console.error(`plan-local check: git ls-files failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}

const tracked = listTracked(["PLAN.md", "docs/ACCEPTANCE.md", "docs/acceptance-*"]);
if (tracked.length > 0) {
  console.error(`plan-local check: local-only file(s) tracked by git: ${tracked.slice(0, 10).join(", ")}`);
  process.exit(1);
}
console.log("plan-local check: OK (PLAN.md and acceptance docs ignored and untracked)");
