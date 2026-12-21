#!/usr/bin/env node
// Guardrail: PLAN.md is a local-only document from v0.8.0 onward.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ignore = readFileSync(path.join(root, ".gitignore"), "utf8").split(/\r?\n/).map((line) => line.trim());
if (!ignore.includes("PLAN.md")) {
  console.error("plan-local check: PLAN.md must be listed in .gitignore");
  process.exit(1);
}
try {
  execFileSync("git", ["ls-files", "--error-unmatch", "PLAN.md"], { cwd: root, stdio: "ignore" });
  console.error("plan-local check: PLAN.md is tracked by git; remove it with `git rm --cached PLAN.md`");
  process.exit(1);
} catch (error) {
  if (error && typeof error === "object" && "status" in error && error.status === 0) process.exit(1);
}
console.log("plan-local check: OK (PLAN.md ignored and untracked)");
