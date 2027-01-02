#!/usr/bin/env node
// Synchronize Colophon's single-source version across packages, core, mcp, web, desktop, and docs.
// Usage: node scripts/bump-version.mjs <X.Y.Z> [--dry-run] [--init-changelog]
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { prependChangelogSkeleton, validateVersion, VERSION_TARGETS } from "./bump-version-lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const initChangelog = args.includes("--init-changelog");
const positional = args.filter((arg) => !arg.startsWith("--"));

if (positional.length !== 1) {
  console.error("Usage: pnpm version:bump <X.Y.Z> [--dry-run] [--init-changelog]");
  process.exit(1);
}

const version = validateVersion(positional[0]);
const updates = [];

for (const target of VERSION_TARGETS) {
  const fullPath = path.join(root, target.path);
  const before = readFileSync(fullPath, "utf8");
  const after = target.update(before, version);
  updates.push({ rel: target.path, fullPath, changed: before !== after, after });
}

let changelogPlan = null;
if (initChangelog) {
  const changelogRel = "web/public/changelog.json";
  const changelogFull = path.join(root, changelogRel);
  const current = JSON.parse(readFileSync(changelogFull, "utf8"));
  const { entries, added } = prependChangelogSkeleton(current, version);
  changelogPlan = {
    rel: changelogRel,
    fullPath: changelogFull,
    changed: added,
    after: `${JSON.stringify(entries, null, 2)}\n`,
  };
}

for (const item of [...updates, ...(changelogPlan ? [changelogPlan] : [])]) {
  const status = item.changed ? (dryRun ? "would update" : "updated") : "unchanged";
  console.log(`${status.padEnd(13)} ${item.rel}`);
  if (!dryRun && item.changed) {
    writeFileSync(item.fullPath, item.after, "utf8");
  }
}

if (!initChangelog) {
  console.log(`\nNext: prepend a bilingual "${version}" entry in web/public/changelog.json, review README*.md summary copy, then run pnpm verify.`);
} else if (!dryRun && changelogPlan?.changed) {
  console.log(`\nNext: replace the TODO placeholders for "${version}" in web/public/changelog.json, update README*.md summary copy, then run pnpm verify.`);
}
