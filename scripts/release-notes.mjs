#!/usr/bin/env node
// Render deterministic bilingual GitHub Release Notes from web/public/changelog.json.
// Usage: node scripts/release-notes.mjs [--version X.Y.Z] [--out path] [--allow-mismatch]
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderReleaseNotes, validateVersion } from "./bump-version-lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);

function readFlag(name) {
  const idx = args.indexOf(name);
  if (idx < 0) return "";
  return args[idx + 1] ?? "";
}

const coreVersion = JSON.parse(readFileSync(path.join(root, "core/package.json"), "utf8")).version;
const requested = readFlag("--version") || coreVersion;
const outFile = readFlag("--out");
const allowMismatch = args.includes("--allow-mismatch");

const version = validateVersion(requested);
if (!allowMismatch && version !== coreVersion) {
  console.error(`Version mismatch: requested ${version}, but core/package.json is ${coreVersion}`);
  process.exit(1);
}

const changelog = JSON.parse(readFileSync(path.join(root, "web/public/changelog.json"), "utf8"));
const markdown = renderReleaseNotes(changelog, version);

if (outFile) {
  writeFileSync(path.resolve(outFile), markdown, "utf8");
  console.log(`release-notes: wrote ${outFile} for v${version}`);
} else {
  process.stdout.write(markdown);
}
