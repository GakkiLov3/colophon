#!/usr/bin/env node
/**
 * Read-only Colophon platform statistics report via the local wrangler login.
 * Uses the same aggregate queries/response shape as GET /api/stats.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildStatsReport } from "../web/functions-lib/stats.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WEB = path.join(ROOT, "web");
const DATABASE = "colophon-stats";
const MAX_DAYS = 365;

function usage() {
  return "Usage: pnpm stats:report [--days N] [--json]\n  --days N  integer 1-365 (default 7)\n  --json    print the aggregate report as JSON";
}

function parseArgs(argv) {
  let days = 7;
  let json = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") {
      json = true;
      continue;
    }
    if (arg === "--help" || arg === "-h") {
      console.log(usage());
      process.exit(0);
    }
    if (arg === "--days") {
      const raw = argv[i + 1];
      i += 1;
      if (!raw || !/^\d+$/.test(raw)) throw new Error(`invalid --days value: ${raw ?? "(missing)"}`);
      days = Number(raw);
      continue;
    }
    if (arg.startsWith("--days=")) {
      const raw = arg.slice("--days=".length);
      if (!/^\d+$/.test(raw)) throw new Error(`invalid --days value: ${raw}`);
      days = Number(raw);
      continue;
    }
    throw new Error(`unknown argument: ${arg}`);
  }
  if (!Number.isSafeInteger(days) || days < 1 || days > MAX_DAYS) {
    throw new Error(`--days must be an integer between 1 and ${MAX_DAYS}`);
  }
  return { days, json };
}

function sqlLiteral(value) {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (value === null || value === undefined) return "NULL";
  return `'${String(value).replaceAll("'", "''")}'`;
}

function parseWranglerResult(stdout) {
  const text = stdout.trim();
  if (!text) throw new Error("wrangler returned no output");
  // Wrangler may print a banner before JSON; locate the JSON payload.
  const candidates = [text.indexOf("["), text.indexOf("{")].filter((value) => value >= 0).sort((a, b) => a - b);
  if (candidates.length === 0) throw new Error("wrangler returned non-JSON output");
  const parsed = JSON.parse(text.slice(candidates[0]));
  const first = Array.isArray(parsed) ? parsed[0] : parsed;
  if (first && Array.isArray(first.results)) return first.results;
  if (first && typeof first === "object" && "results" in first && Array.isArray(first.results)) return first.results;
  throw new Error("wrangler returned an unexpected JSON shape");
}

function runSql(sql) {
  const npx = process.platform === "win32" ? "npx.cmd" : "npx";
  const result = spawnSync(
    npx,
    ["wrangler", "d1", "execute", DATABASE, "--remote", "--json", "--command", sql],
    {
      cwd: WEB,
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
      timeout: 120_000,
      env: process.env,
    },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const detail = `${result.stderr ?? ""}\n${result.stdout ?? ""}`.trim().split("\n").slice(-4).join("\n");
    if (/not authenticated|login|authorization|OAuth/i.test(detail)) {
      throw new Error(`wrangler is not authenticated for D1. Run \`npx wrangler login\` in web/ and retry.\n${detail}`);
    }
    throw new Error(`wrangler d1 execute failed (exit ${result.status}).\n${detail}`);
  }
  return parseWranglerResult(result.stdout ?? "");
}

function createCliDatabase() {
  return {
    prepare(query) {
      const values = [];
      const statement = {
        bind(...next) {
          values.push(...next);
          return statement;
        },
        async all() {
          const parts = query.split("?");
          if (parts.length - 1 !== values.length) {
            throw new Error(`SQL placeholder mismatch (${values.length} values, ${parts.length - 1} placeholders)`);
          }
          let sql = parts[0] ?? "";
          for (let i = 0; i < values.length; i += 1) {
            sql += sqlLiteral(values[i]) + (parts[i + 1] ?? "");
          }
          return { results: runSql(sql) };
        },
        async run() {
          return { success: true };
        },
      };
      return statement;
    },
  };
}

function pad(value) {
  return String(value).padStart(6);
}

function printReport(report) {
  const dateLabel = `${report.days} 天`;
  console.log(`Colophon 平台统计（最近 ${dateLabel}，UTC；生成于 ${report.generatedAt}）`);
  console.log("");
  console.log("概览");
  console.log(`  Landing 访问量: ${report.landing.views}`);
  console.log(`  App 打开量:     ${report.app.opens}`);
  console.log(`  区间新建网站:   ${report.sites.created}`);
  console.log(`  区间独立创建者: ${report.sites.creators}`);
  console.log(`  累计新建网站:   ${report.sites.allTime.created}`);
  console.log(`  累计独立创建者: ${report.sites.allTime.creators}（稳定匿名 hash，精确去重）`);
  console.log("");
  console.log("按日趋势（Landing / App 的 UV 为当日去重，跨天不可相加）");
  const days = new Map();
  for (const row of report.landing.daily) days.set(row.day, { day: row.day, lv: row.views, luv: row.uv, ao: 0, auv: 0, sc: 0, scu: 0 });
  for (const row of report.app.daily) {
    const entry = days.get(row.day) ?? { day: row.day, lv: 0, luv: 0, ao: 0, auv: 0, sc: 0, scu: 0 };
    entry.ao = row.opens;
    entry.auv = row.uv;
    days.set(row.day, entry);
  }
  for (const row of report.sites.daily) {
    const entry = days.get(row.day) ?? { day: row.day, lv: 0, luv: 0, ao: 0, auv: 0, sc: 0, scu: 0 };
    entry.sc = row.created;
    entry.scu = row.creators;
    days.set(row.day, entry);
  }
  if (days.size === 0) {
    console.log("  （暂无数据）");
  } else {
    console.log("  date        landing_v  landing_uv  app_open  app_uv  sites  creators");
    for (const entry of [...days.values()].sort((a, b) => a.day.localeCompare(b.day))) {
      console.log(
        `  ${entry.day} ${pad(entry.lv)} ${pad(entry.luv)} ${pad(entry.ao)} ${pad(entry.auv)} ${pad(entry.sc)} ${pad(entry.scu)}`,
      );
    }
  }
  console.log("");
  console.log("App 页面访问分布（规范化路由，不含文章 slug / 查询串）");
  if (report.app.routes.length === 0) {
    console.log("  （暂无数据）");
  } else {
    console.log("  route       views   每日 UV");
    for (const row of report.app.routes) console.log(`  ${row.route.padEnd(10)} ${pad(row.views)} ${pad(row.uv)}`);
  }
  console.log("");
  console.log("建站来源");
  if (report.sites.bySource.length === 0) {
    console.log("  （暂无数据）");
  } else {
    for (const row of report.sites.bySource) console.log(`  ${row.source.padEnd(4)} ${pad(row.created)}`);
  }
  console.log("");
  console.log("说明：Landing / App 使用每日轮换匿名 hash，只展示每日 UV；建站独立创建者使用稳定匿名 hash，累计值精确。");
}

async function main() {
  const { days, json } = parseArgs(process.argv.slice(2));
  const report = await buildStatsReport(createCliDatabase(), days);
  if (json) console.log(JSON.stringify(report, null, 2));
  else printReport(report);
}

main().catch((error) => {
  console.error(`stats:report: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
