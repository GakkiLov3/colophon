#!/usr/bin/env node
// Production healthcheck used by .github/workflows/healthcheck.yml.
// Read-only against production; creates/updates/closes incident issues through the GitHub REST API.
import {
  DEFAULT_BASE_URL,
  DEFAULT_TIMEOUT_MS,
  probeSite,
  runAlerts,
} from "./healthcheck-lib.mjs";

function usage() {
  return [
    "Usage: node scripts/healthcheck.mjs [options]",
    "  --base <url>        base URL to probe (default: https://colophonapp.pages.dev)",
    "  --timeout <ms>      per-request timeout (default: 15000)",
    "  --simulate-failure  force a synthetic failure (drill only; does not break production)",
    "  --dry-run           print planned GitHub actions without calling the GitHub API",
    "  --help              show this help",
    "",
    "Environment for real alerting (not needed with --dry-run): GITHUB_TOKEN, GITHUB_REPOSITORY",
  ].join("\n");
}

function parseArgs(argv) {
  const options = {
    base: DEFAULT_BASE_URL,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    simulateFailure: false,
    dryRun: false,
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
    else if (arg === "--simulate-failure") options.simulateFailure = true;
    else if (arg === "--dry-run") options.dryRun = true;
    else if (arg === "--base") options.base = takeValue();
    else if (arg === "--timeout") {
      const raw = takeValue();
      if (!/^\d+$/.test(raw) || Number(raw) < 1) throw new Error(`invalid --timeout value: ${raw}`);
      options.timeoutMs = Number(raw);
    } else throw new Error(`unknown argument: ${arg}`);
  }
  return options;
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`[healthcheck] ${error instanceof Error ? error.message : String(error)}`);
    console.error(usage());
    process.exit(2);
  }
  if (options.help) {
    console.log(usage());
    return;
  }
  if (options.simulateFailure) {
    console.log("[SIMULATE] --simulate-failure is enabled: the synthetic failure below is a drill, not a production outage.");
  }
  const base = options.base.replace(/\/+$/, "");
  console.log(`[healthcheck] base=${base} dryRun=${options.dryRun}`);
  const results = await probeSite({
    baseUrl: base,
    timeoutMs: options.timeoutMs,
    simulateFailure: options.simulateFailure,
  });
  for (const result of results) {
    const tag = result.simulated ? "FAIL(simulated)" : result.ok ? "PASS" : "FAIL";
    console.log(`${tag}  ${result.name} ${result.path} status=${result.status} ${result.durationMs}ms — ${result.detail}`);
  }

  const repo = process.env.GITHUB_REPOSITORY || "";
  const token = process.env.GITHUB_TOKEN || "";
  if (!options.dryRun && (!repo || !token)) {
    console.error("[healthcheck] GITHUB_TOKEN and GITHUB_REPOSITORY are required unless --dry-run is set.");
    process.exit(2);
  }
  let alert;
  try {
    alert = await runAlerts({
      results,
      baseUrl: base,
      repo,
      token,
      dryRun: options.dryRun,
    });
  } catch (error) {
    console.error(`[healthcheck] alerting failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(2);
  }
  if (alert.actions.length === 0) {
    console.log("[healthcheck] no GitHub issue action needed");
  } else {
    for (const action of alert.actions) {
      const prefix = alert.dryRun ? "[dry-run]" : "[action]";
      console.log(`${prefix} ${action.action}: ${action.detail}`);
    }
  }
  if (alert.issueUrl) console.log(`[healthcheck] incident: ${alert.issueUrl}`);

  const failed = results.filter((result) => !result.ok);
  if (failed.length > 0) {
    if (options.simulateFailure) {
      console.log(`[SIMULATE] drill finished with ${failed.length} failed check(s); real failures may be hidden in this run.`);
    }
    console.error(`[healthcheck] FAIL (${failed.length} of ${results.length} checks failed)`);
    process.exit(1);
  }
  console.log(`[healthcheck] PASS (${results.length} checks)`);
}

main().catch((error) => {
  console.error(`[healthcheck] unexpected error: ${error instanceof Error ? error.stack || error.message : String(error)}`);
  process.exit(2);
});
