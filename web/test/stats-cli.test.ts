import assert from "node:assert/strict";
import test from "node:test";
import {
  createCliDatabase,
  formatReport,
  parseArgs,
  parseWranglerResult,
  sqlLiteral,
  usage,
} from "../../scripts/stats-report.mjs";

test("stats CLI parses days/json arguments and rejects invalid input", () => {
  assert.deepEqual(parseArgs([]), { help: false, days: 7, json: false });
  assert.deepEqual(parseArgs(["--days", "30", "--json"]), { help: false, days: 30, json: true });
  assert.deepEqual(parseArgs(["--days=90"]), { help: false, days: 90, json: false });
  assert.equal(parseArgs(["--help"]).help, true);
  assert.match(usage(), /--days N/);
  for (const bad of [["--days", "0"], ["--days", "366"], ["--days", "abc"], ["--days=1.5"], ["--days"], ["--other"]]) {
    assert.throws(() => parseArgs(bad), bad.join(" "));
  }
});

test("stats CLI quotes SQL literals and binds placeholders without leaking raw values into format", async () => {
  assert.equal(sqlLiteral("2026-12-21"), "'2026-12-21'");
  assert.equal(sqlLiteral("o'clock"), "'o''clock'");
  assert.equal(sqlLiteral(12), "12");
  assert.equal(sqlLiteral(null), "NULL");

  const seen: string[] = [];
  const db = createCliDatabase((sql: string) => {
    seen.push(sql);
    return [{ day: "2026-12-21", count: 2 }];
  });
  const result = await db.prepare("SELECT day FROM t WHERE day >= ? AND n = ?").bind("2026-12-21", 2).all();
  assert.deepEqual(result.results, [{ day: "2026-12-21", count: 2 }]);
  assert.equal(seen[0], "SELECT day FROM t WHERE day >= '2026-12-21' AND n = 2");
  await assert.rejects(() => db.prepare("SELECT ?").bind("a", "b").all(), /placeholder mismatch/);
  await assert.rejects(() => db.prepare("SELECT ?").all(), /placeholder mismatch/);
});

test("stats CLI extracts wrangler JSON despite banners/warnings and trailing output", () => {
  const payload = JSON.stringify([{ success: true, results: [{ day: "2026-12-21", n: 3 }] }]);
  assert.deepEqual(parseWranglerResult(payload), [{ day: "2026-12-21", n: 3 }]);
  assert.deepEqual(parseWranglerResult(`Wrangler banner [INFO] (not json)\n${payload}\nDone!`), [{ day: "2026-12-21", n: 3 }]);
  assert.deepEqual(parseWranglerResult(`prefix\n${JSON.stringify({ results: [{ x: "a[b]{c}" }] })}\nlog [1]`), [{ x: "a[b]{c}" }]);
  assert.deepEqual(parseWranglerResult(JSON.stringify({ results: [1, 2] })), [1, 2]);
  assert.throws(() => parseWranglerResult(""), /no output/);
  assert.throws(() => parseWranglerResult("not json at all"), /unexpected JSON shape/);
  assert.throws(() => parseWranglerResult('{"other":true}'), /unexpected JSON shape/);
});

test("stats CLI human report includes summaries, route/source tables, and UV caveat", () => {
  const report = {
    generatedAt: "2026-12-21T03:00:00.000Z",
    days: 7,
    landing: { views: 2, daily: [{ day: "2026-12-21", views: 2, uv: 2 }] },
    app: {
      opens: 3,
      daily: [{ day: "2026-12-21", opens: 3, uv: 1 }],
      routes: [{ route: "overview", views: 2, uv: 2 }],
    },
    sites: {
      created: 1,
      creators: 1,
      retainedCreators: 1,
      daily: [{ day: "2026-12-21", created: 1, creators: 1 }],
      bySource: [{ source: "mcp", created: 1 }],
      allTime: { created: 1 },
    },
  };
  const text = formatReport(report);
  assert.match(text, /Landing 访问量: 2/);
  assert.match(text, /App 打开量:\s+3/);
  assert.match(text, /区间新建网站:\s+1/);
  assert.match(text, /累计新建网站:\s+1/);
  assert.match(text, /近 365 天独立创建者:\s+1/);
  assert.match(text, /365 天后清理/);
  assert.match(text, /2026-12-21\s+2\s+2\s+3\s+1\s+1\s+1/);
  assert.match(text, /overview\s+2\s+2/);
  assert.match(text, /mcp\s+1/);
  assert.match(text, /跨天不可相加/);
  const empty = formatReport({
    generatedAt: "2026-12-21T03:00:00.000Z",
    days: 1,
    landing: { views: 0, daily: [] },
    app: { opens: 0, daily: [], routes: [] },
    sites: { created: 0, creators: 0, retainedCreators: 0, daily: [], bySource: [], allTime: { created: 0 } },
  });
  assert.match(empty, /暂无数据/);
});
