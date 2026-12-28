#!/usr/bin/env node
/**
 * Read-only Colophon platform statistics report via the local wrangler login.
 * Uses the same aggregate queries/response shape as GET /api/stats.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildStatsReport } from "../web/functions-lib/stats.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WEB = path.join(ROOT, "web");
const DATABASE = "colophon-stats";
const MAX_DAYS = 365;

export function usage() {
  return "Usage: pnpm stats:report [--days N] [--json]\n  --days N  integer 1-365 (default 7)\n  --json    print the aggregate report as JSON";
}

export function parseArgs(argv) {
  let days = 7;
  let json = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") {
      json = true;
      continue;
    }
    if (arg === "--help" || arg === "-h") return { help: true, days, json };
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
  return { help: false, days, json };
}

export function sqlLiteral(value) {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (value === null || value === undefined) return "NULL";
  return `'${String(value).replaceAll("'", "''")}'`;
}

function resultsFromParsed(parsed) {
  const first = Array.isArray(parsed) ? parsed[0] : parsed;
  if (first && typeof first === "object" && Array.isArray(first.results)) return first.results;
  return null;
}

function findBalancedJson(text, start) {
  const open = text[start];
  const close = open === "[" ? "]" : "}";
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escape) escape = false;
      else if (ch === "\\") escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/**
 * Wrangler can print banners/warnings on stdout before or after its JSON result.
 * Prefer full-output JSON, then parse the first balanced JSON block that has a
 * `results` array from any line or bracket position.
 */
export function parseWranglerResult(stdout) {
  const text = String(stdout ?? "").trim();
  if (!text) throw new Error("wrangler returned no output");
  const tryText = (candidate) => {
    try {
      return resultsFromParsed(JSON.parse(candidate));
    } catch {
      return null;
    }
  };
  const full = tryText(text);
  if (full) return full;

  const starts = [];
  let offset = 0;
  for (const line of text.split("\n")) {
    const trimmed = line.trimStart();
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
      starts.push(offset + (line.length - trimmed.length));
    }
    offset += line.length + 1;
  }
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === "[" || text[i] === "{") starts.push(i);
  }
  for (const start of new Set(starts)) {
    if (text[start] !== "[" && text[start] !== "{") continue;
    const slice = findBalancedJson(text, start);
    if (!slice) continue;
    const parsed = tryText(slice);
    if (parsed) return parsed;
  }
  throw new Error("wrangler returned an unexpected JSON shape");
}

function runSql(sql) {
  const pnpm = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
  const result = spawnSync(
    pnpm,
    ["exec", "wrangler", "d1", "execute", DATABASE, "--remote", "--json", "--command", sql],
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
      throw new Error(`wrangler is not authenticated for D1. Run \`pnpm exec wrangler login\` in web/ and retry.\n${detail}`);
    }
    throw new Error(`wrangler d1 execute failed (exit ${result.status}).\n${detail}`);
  }
  return parseWranglerResult(result.stdout ?? "");
}

export function createCliDatabase(runSqlImpl = runSql) {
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
          return { results: runSqlImpl(sql) };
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

export function formatReport(report) {
  const lines = [];
  const dateLabel = `${report.days} 天`;
  lines.push(`Colophon 平台统计（最近 ${dateLabel}，UTC；生成于 ${report.generatedAt}）`);
  lines.push("");
  lines.push("概览");
  lines.push(`  Landing 访问量: ${report.landing.views}`);
  lines.push(`  App 打开量:     ${report.app.opens}`);
  lines.push(`  区间新建网站:   ${report.sites.created}`);
  lines.push(`  区间独立创建者: ${report.sites.creators}`);
  lines.push(`  累计新建网站:   ${report.sites.allTime.created}（无标识累计表，不随每日行清理）`);
  lines.push(`  近 365 天独立创建者: ${report.sites.retainedCreators}（当前保留窗口内稳定匿名 hash，精确去重）`);
  lines.push("");
  lines.push("按日趋势（Landing / App 的 UV 为当日去重，跨天不可相加）");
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
    lines.push("  （暂无数据）");
  } else {
    lines.push("  date        landing_v  landing_uv  app_open  app_uv  sites  creators");
    for (const entry of [...days.values()].sort((a, b) => a.day.localeCompare(b.day))) {
      lines.push(
        `  ${entry.day} ${pad(entry.lv)} ${pad(entry.luv)} ${pad(entry.ao)} ${pad(entry.auv)} ${pad(entry.sc)} ${pad(entry.scu)}`,
      );
    }
  }
  lines.push("");
  lines.push("App 页面访问分布（规范化路由，不含文章 slug / 查询串）");
  if (report.app.routes.length === 0) {
    lines.push("  （暂无数据）");
  } else {
    lines.push("  route       views   每日 UV");
    for (const row of report.app.routes) lines.push(`  ${row.route.padEnd(10)} ${pad(row.views)} ${pad(row.uv)}`);
  }
  lines.push("");
  lines.push("建站来源");
  if (report.sites.bySource.length === 0) {
    lines.push("  （暂无数据）");
  } else {
    for (const row of report.sites.bySource) lines.push(`  ${row.source.padEnd(4)} ${pad(row.created)}`);
  }
  lines.push("");
  lines.push("说明：Landing / App 使用每日轮换匿名 hash，只展示每日 UV；建站独立创建者使用稳定匿名 hash，仅统计近 365 天保留窗口；每日行超过 365 天后清理，累计新建网站来自不含创建者标识的累计表。");
  return lines.join("\n");
}

async function main() {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.help) {
    console.log(usage());
    return;
  }
  const report = await buildStatsReport(createCliDatabase(), parsed.days);
  if (parsed.json) console.log(JSON.stringify(report, null, 2));
  else console.log(formatReport(report));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`stats:report: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
}
