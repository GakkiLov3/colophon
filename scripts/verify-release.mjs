#!/usr/bin/env node
// Post-deploy consistency check for Colophon production. Read-only: never pushes, tags or deploys.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_BASE_URL,
  DEFAULT_TIMEOUT_MS,
  validateReleaseContext,
  verifyRelease,
} from "./verify-release-lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function usage() {
  return [
    "Usage: node scripts/verify-release.mjs [options]",
    "  --sha <sha>       commit SHA this local dist was built from (default: git rev-parse HEAD)",
    "  --dist <dir>      local build directory (default: web/dist)",
    "  --base <url>      production base URL (default: https://colophonapp.pages.dev)",
    "  --timeout <ms>    per-request timeout (default: 15000)",
    "  --help            show this help",
  ].join("\n");
}

function parseArgs(argv) {
  const options = {
    sha: null,
    dist: "web/dist",
    base: DEFAULT_BASE_URL,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const takeValue = () => {
      const value = argv[i + 1];
      i += 1;
      if (!value || value.startsWith("--")) throw new Error(`missing value for ${arg}`);
      return value;
    };
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--sha") options.sha = takeValue();
    else if (arg === "--dist") options.dist = takeValue();
    else if (arg === "--base") options.base = takeValue();
    else if (arg === "--timeout") {
      const raw = takeValue();
      if (!/^\d+$/.test(raw) || Number(raw) < 1) throw new Error(`invalid --timeout value: ${raw}`);
      options.timeoutMs = Number(raw);
    } else throw new Error(`unknown argument: ${arg}`);
  }
  return options;
}

function resolveHeadSha() {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

function readWorkingTreeStatus() {
  try {
    return execFileSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8" });
  } catch {
    return "UNAVAILABLE";
  }
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`[verify-release] ${error instanceof Error ? error.message : String(error)}`);
    console.error(usage());
    process.exit(2);
  }
  if (options.help) {
    console.log(usage());
    return;
  }
  const headSha = resolveHeadSha();
  const sha = options.sha || headSha || "unknown";
  const context = validateReleaseContext({
    headSha,
    requestedSha: options.sha || "",
    statusPorcelain: readWorkingTreeStatus(),
  });
  const distDir = path.resolve(root, options.dist);
  console.log(`[verify-release] base=${options.base} dist=${distDir} sha=${sha}`);
  for (const check of context.checks) {
    console.log(`${check.ok ? "PASS" : "FAIL"}  ${check.name}: ${check.detail}`);
  }
  if (!context.ok) {
    const failed = context.checks.filter((check) => !check.ok).length;
    console.error(`\n[verify-release] FAIL (${failed} release-context check(s) failed). Commit or clean the working tree, rebuild from that exact commit, then re-run.`);
    process.exit(1);
  }
  const result = await verifyRelease({
    baseUrl: options.base,
    sha,
    distDir,
    timeoutMs: options.timeoutMs,
  });
  for (const check of result.checks) {
    console.log(`${check.ok ? "PASS" : "FAIL"}  ${check.name}: ${check.detail}`);
  }
  if (!result.ok) {
    const failed = result.checks.filter((check) => !check.ok).length;
    console.error(`\n[verify-release] FAIL (${failed} check(s) failed). If production and local dist differ, check that main was pushed from a clean tree and Cloudflare Pages deployed the same SHA (deployment metadata commit_hash must equal ${sha}).`);
    process.exit(1);
  }
  console.log(`\n[verify-release] PASS (${context.checks.length + result.checks.length} checks) for ${sha}`);
}

main().catch((error) => {
  console.error(`[verify-release] unexpected error: ${error instanceof Error ? error.stack || error.message : String(error)}`);
  process.exit(2);
});
