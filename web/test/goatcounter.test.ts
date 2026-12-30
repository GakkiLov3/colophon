import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { onRequest as onStats } from "../functions/api/stats.ts";
import {
  GOATCOUNTER_DASHBOARD_URL,
  GOATCOUNTER_SITE_CODE,
  fetchGoatCounterPanel,
  parseGoatCounterHits,
  parseGoatCounterStats,
  parseGoatCounterTotal,
  type GoatCounterPanel,
} from "../functions-lib/stats.ts";
import {
  PLATFORM_GOATCOUNTER_ENDPOINT,
  PLATFORM_GOATCOUNTER_SCRIPT_URL,
  loadPlatformGoatCounter,
  trackGoatCounter,
  trackGoatCounterAppOpen,
  trackGoatCounterRoute,
  type GoatCounterWindow,
} from "../src/lib/visits.ts";

const ORIGIN = "https://colophonapp.pages.dev";

function makeGoatCounterFetch() {
  const calls: { url: string; init?: RequestInit }[] = [];
  const payloadFor = (url: string) => {
    const parsed = new URL(url);
    switch (parsed.pathname) {
      case "/api/v0/stats/total":
        return {
          total: 5,
          stats: [
            { day: "2026-12-14", daily: 99 },
            { day: "2026-12-20", daily: 2 },
            { day: "2026-12-21", daily: 3 },
            { day: "2026-12-22", daily: 88 },
          ],
        };
      case "/api/v0/stats/hits":
        return {
          hits: [
            { path: "/app/posts", title: "Posts", count: 3 },
            { path: "/", title: "Colophon", count: 2 },
            { path: "", title: "skip", count: 9 },
          ],
        };
      case "/api/v0/stats/toprefs":
        return { stats: [{ name: "Google", count: 4 }, { name: "", count: 1 }] };
      case "/api/v0/stats/browsers":
        return { stats: [{ name: "Chrome", count: 5 }] };
      case "/api/v0/stats/systems":
        return { stats: [{ name: "macOS", count: 5 }] };
      case "/api/v0/stats/locations":
        return { stats: [{ name: "Hong Kong", count: 3 }] };
      case "/api/v0/stats/languages":
        return { stats: [{ name: "zh", count: 4 }] };
      default:
        return { error: "not found" };
    }
  };
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    return new Response(JSON.stringify(payloadFor(url)), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  return { calls, fetchImpl };
}

function assertPanelSafe(panel: GoatCounterPanel, token: string): void {
  const serialized = JSON.stringify(panel);
  assert.equal(serialized.includes(token), false);
  assert.equal(serialized.includes("Bearer"), false);
}

test("GoatCounter parsers validate totals, daily bounds, entries, and hits", () => {
  assert.deepEqual(
    parseGoatCounterTotal(
      { total: 5, stats: [{ day: "2026-12-20", daily: 2 }, { day: "2026-12-21", daily: 3 }, { day: "bad", daily: 1 }] },
      "2026-12-20",
      "2026-12-21",
    ),
    { total: 5, daily: [{ day: "2026-12-20", count: 2 }, { day: "2026-12-21", count: 3 }] },
  );
  assert.equal(parseGoatCounterTotal({ total: -1 }), null);
  assert.deepEqual(parseGoatCounterTotal({ stats: [{ day: "2026-12-21", daily: 2 }] }), {
    total: 2,
    daily: [{ day: "2026-12-21", count: 2 }],
  });
  assert.deepEqual(parseGoatCounterStats({ stats: [{ name: "Chrome", count: 2 }, { name: "Firefox", count: -1 }, { name: "", count: 3 }] }), [
    { name: "Chrome", count: 2 },
  ]);
  assert.deepEqual(parseGoatCounterHits({ hits: [{ path: "/", title: "Home", count: 1 }, { path: "", count: 2 }] }), [
    { path: "/", title: "Home", count: 1 },
  ]);
  assert.deepEqual(parseGoatCounterStats(null), []);
});

test("GoatCounter panel returns not_configured without a token and never fetches", async () => {
  let calls = 0;
  const panel = await fetchGoatCounterPanel(undefined, 7, new Date("2026-12-21T12:00:00Z"), {
    fetchImpl: (async () => {
      calls += 1;
      return new Response("{}");
    }) as typeof fetch,
  });
  assert.equal(calls, 0);
  assert.equal(panel.configured, false);
  assert.equal(panel.available, false);
  assert.equal(panel.reason, "not_configured");
  assert.equal(panel.code, GOATCOUNTER_SITE_CODE);
  assert.equal(panel.dashboardUrl, GOATCOUNTER_DASHBOARD_URL);
  assert.deepEqual(panel.pages, []);
});

test("GoatCounter panel fetches bounded read-only stats and parses the dashboard payload", async () => {
  const { calls, fetchImpl } = makeGoatCounterFetch();
  const token = "gc-readonly-secret";
  const panel = await fetchGoatCounterPanel(token, 2, new Date("2026-12-21T12:00:00Z"), {
    fetchImpl,
    minIntervalMs: 0,
    sleep: async () => {},
  });
  assert.equal(panel.configured, true);
  assert.equal(panel.available, true);
  assert.equal(panel.total, 5);
  assert.deepEqual(panel.daily, [{ day: "2026-12-20", count: 2 }, { day: "2026-12-21", count: 3 }]);
  assert.deepEqual(panel.pages, [
    { path: "/app/posts", title: "Posts", count: 3 },
    { path: "/", title: "Colophon", count: 2 },
  ]);
  assert.deepEqual(panel.refs, [{ name: "Google", count: 4 }]);
  assert.deepEqual(panel.browsers, [{ name: "Chrome", count: 5 }]);
  assert.deepEqual(panel.systems, [{ name: "macOS", count: 5 }]);
  assert.deepEqual(panel.locations, [{ name: "Hong Kong", count: 3 }]);
  assert.deepEqual(panel.languages, [{ name: "zh", count: 4 }]);
  assert.equal(calls.length, 7);
  for (const call of calls) {
    const url = new URL(call.url);
    assert.equal(url.origin, "https://colophonapp.goatcounter.com");
    assert.equal(url.pathname.startsWith("/api/v0/"), true);
    assert.equal(url.searchParams.get("start"), "2026-12-20T00:00:00Z");
    assert.equal(url.searchParams.get("end"), "2026-12-21T23:59:59Z");
    if (url.pathname !== "/api/v0/stats/total") assert.equal(url.searchParams.get("limit"), "10");
    const headers = call.init?.headers as Record<string, string>;
    assert.equal(headers.Authorization, `Bearer ${token}`);
    assert.equal(headers.Accept, "application/json");
    assert.equal(call.init?.method, "GET");
  }
  assertPanelSafe(panel, token);
});

test("GoatCounter panel retries one 429 and degrades safely when GoatCounter fails", async () => {
  const token = "gc-retry-secret";
  let calls = 0;
  const fetchImpl = (async (input: string | URL | Request) => {
    calls += 1;
    if (calls === 1) {
      return new Response(JSON.stringify({ error: "rate limited" }), {
        status: 429,
        headers: { "Retry-After": "0.01" },
      });
    }
    const path = new URL(String(input)).pathname;
    if (path === "/api/v0/stats/total") return new Response(JSON.stringify({ total: 1, stats: [] }));
    if (path === "/api/v0/stats/hits") return new Response(JSON.stringify({ hits: [] }));
    return new Response(JSON.stringify({ stats: [] }));
  }) as typeof fetch;
  const retried = await fetchGoatCounterPanel(token, 7, new Date("2026-12-21T12:00:00Z"), {
    fetchImpl,
    minIntervalMs: 0,
    sleep: async () => {},
  });
  assert.equal(retried.available, true);
  assert.equal(retried.total, 1);
  assert.equal(calls, 8);

  const failing = await fetchGoatCounterPanel(token, 7, new Date("2026-12-21T12:00:00Z"), {
    fetchImpl: (async () => new Response("no", { status: 500 })) as typeof fetch,
    minIntervalMs: 0,
  });
  assert.equal(failing.configured, true);
  assert.equal(failing.available, false);
  assert.equal(failing.reason, "unavailable");
  assert.equal(failing.total, null);
  assertPanelSafe(failing, token);

  let malformedCalls = 0;
  const malformed = await fetchGoatCounterPanel(token, 7, new Date("2026-12-21T12:00:00Z"), {
    fetchImpl: (async () => {
      malformedCalls += 1;
      return new Response(JSON.stringify({ nonsense: true }));
    }) as typeof fetch,
    minIntervalMs: 0,
  });
  assert.equal(malformed.available, false);
  assert.equal(malformed.reason, "unavailable");
  assert.equal(malformedCalls, 1); // malformed primary payload fails fast before other endpoints
});

test("GoatCounter panel paces requests, caps 429 retry waits, and enforces an overall deadline", async () => {
  const token = "gc-pacing-secret";
  const sleeps: number[] = [];
  let calls = 0;
  const fetchImpl = (async (input: string | URL | Request) => {
    calls += 1;
    if (calls === 1) return new Response("{}", { status: 429, headers: { "Retry-After": "99" } });
    const path = new URL(String(input)).pathname;
    if (path === "/api/v0/stats/total") return new Response(JSON.stringify({ total: 1, stats: [] }));
    if (path === "/api/v0/stats/hits") return new Response(JSON.stringify({ hits: [] }));
    return new Response(JSON.stringify({ stats: [] }));
  }) as typeof fetch;
  const paced = await fetchGoatCounterPanel(token, 7, new Date("2026-12-21T12:00:00Z"), {
    fetchImpl,
    minIntervalMs: 300,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  });
  assert.equal(paced.available, true);
  assert.equal(calls, 8);
  assert.equal(sleeps[0], 2000); // Retry-After 99 is capped at 2s
  assert.deepEqual(sleeps.slice(1), [300, 300, 300, 300, 300, 300]);

  let aborted = false;
  const hangingFetch = ((_: string | URL | Request, init?: RequestInit) =>
    new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener("abort", () => {
        aborted = true;
        reject(new DOMException("aborted", "AbortError"));
      });
    })) as typeof fetch;
  const started = Date.now();
  const timedOut = await fetchGoatCounterPanel(token, 7, new Date("2026-12-21T12:00:00Z"), {
    fetchImpl: hangingFetch,
    totalTimeoutMs: 30,
    minIntervalMs: 0,
    sleep: async () => {},
  });
  assert.equal(timedOut.available, false);
  assert.equal(timedOut.reason, "unavailable");
  assert.equal(aborted, true);
  assert.ok(Date.now() - started < 1000);
});

test("stats API includes the GoatCounter panel without leaking its token or failing D1 when GoatCounter is down", async () => {
  // Build the minimal D1 shim inline so this test stays independent of stats.test.ts.
  const { DatabaseSync } = await import("node:sqlite");
  const raw = new DatabaseSync(":memory:");
  raw.exec(readFileSync(new URL("../migrations/0001_stats.sql", import.meta.url), "utf8"));
  raw.exec(readFileSync(new URL("../migrations/0002_stats_retention.sql", import.meta.url), "utf8"));
  raw.exec(readFileSync(new URL("../migrations/0003_rate_limits.sql", import.meta.url), "utf8"));
  const db = {
    prepare(query: string) {
      let values: unknown[] = [];
      const statement = {
        bind(...next: unknown[]) {
          values = next;
          return statement;
        },
        async run() {
          return { success: true };
        },
        async all() {
          return { success: true, results: raw.prepare(query).all(...values) as Record<string, unknown>[] };
        },
      };
      return statement;
    },
    async batch(statements: Array<{ run(): Promise<{ success: boolean }> }>) {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      return results;
    },
  };
  const env = {
    STATS_DB: db,
    STATS_HASH_SECRET: "hash-secret",
    STATS_ADMIN_TOKEN: "admin-token",
    GOATCOUNTER_API_TOKEN: "gc-api-secret",
  };
  const request = new Request(`${ORIGIN}/api/stats?days=7`, {
    headers: { Authorization: "Bearer admin-token", "CF-Connecting-IP": "203.0.113.77" },
  });
  const originalFetch = globalThis.fetch;
  try {
    const { fetchImpl } = makeGoatCounterFetch();
    globalThis.fetch = fetchImpl;
    const response = await onStats({ request, env });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.goatcounter.configured, true);
    assert.equal(body.goatcounter.available, true);
    assert.equal(body.goatcounter.total, 5);
    assert.equal(JSON.stringify(body).includes("gc-api-secret"), false);

    globalThis.fetch = (async () => new Response("down", { status: 500 })) as typeof fetch;
    const degraded = await onStats({ request, env });
    assert.equal(degraded.status, 200);
    const degradedBody = await degraded.json();
    assert.equal(degradedBody.goatcounter.available, false);
    assert.equal(degradedBody.days, 7);
    assert.equal(degradedBody.landing.views, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
  const noGc = await onStats({ request, env: { ...env, GOATCOUNTER_API_TOKEN: undefined } });
  assert.equal((await noGc.json()).goatcounter.reason, "not_configured");
});

test("GoatCounter browser loader injects count.js once on the production host and queues SPA paths", () => {
  // The fake environment keeps the script insertion and onload queue deterministic.
  const calls: string[] = [];
  const appended: Array<Record<string, unknown>> = [];
  let loadHandler: (() => void) | null = null;
  let existing = false;
  const doc = {
    querySelector(selector: string) {
      return existing && selector.includes("data-colophon-goatcounter") ? {} : null;
    },
    createElement() {
      const el: Record<string, unknown> = {
        attrs: {},
        setAttribute(key: string, value: string) {
          (el.attrs as Record<string, string>)[key] = value;
        },
        addEventListener(type: string, handler: () => void) {
          if (type === "load") loadHandler = handler;
        },
      };
      return el;
    },
    head: {
      appendChild(el: Record<string, unknown>) {
        appended.push(el);
        existing = true;
      },
    },
  } as unknown as Document;
  const win = {} as GoatCounterWindow;

  assert.equal(loadPlatformGoatCounter({ allowed: false, win, doc }), false);
  assert.equal(appended.length, 0);
  assert.equal(trackGoatCounterAppOpen({ allowed: true, win, doc }), true);
  assert.equal(appended.length, 1);
  const script = appended[0]!;
  assert.equal(script.async, true);
  assert.equal(script.src, PLATFORM_GOATCOUNTER_SCRIPT_URL);
  assert.deepEqual(script.attrs, {
    "data-goatcounter": PLATFORM_GOATCOUNTER_ENDPOINT,
    "data-goatcounter-settings": JSON.stringify({ no_onload: true }),
    "data-colophon-goatcounter": "true",
  });
  assert.equal(PLATFORM_GOATCOUNTER_ENDPOINT, "https://colophonapp.goatcounter.com/count");
  // Queue until count.js defines window.goatcounter, then flush without dropping the first path.
  win.goatcounter = { count: (options) => calls.push(options.path ?? "") };
  loadHandler?.();
  assert.deepEqual(calls, ["/app/"]);
  assert.equal(trackGoatCounterRoute("posts", { allowed: true, win, doc }), true);
  assert.equal(trackGoatCounter("/app/site", { allowed: true, win, doc }), true);
  assert.equal(trackGoatCounter("/app/hidden", { allowed: false, win, doc }), false);
  assert.deepEqual(calls, ["/app/", "/app/posts", "/app/site"]);
  assert.equal(appended.length, 1);

  const landing = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(landing, /https:\/\/gc\.zgo\.at\/count\.js/);
  assert.match(landing, /data-goatcounter/);
  assert.match(landing, /https:\/\/colophonapp\.goatcounter\.com\/count/);
  assert.match(landing, /no_onload/);
  assert.match(landing, /window\.goatcounter\.count\(\{ path: "\/" \}\)/);
  const appSource = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
  assert.match(appSource, /trackGoatCounterAppOpen\(\)/);
  assert.match(appSource, /trackGoatCounterRoute\(category\)/);

  const dashboard = readFileSync(new URL("../admin/stats/index.html", import.meta.url), "utf8");
  assert.match(dashboard, /id="gc-title"/);
  assert.match(dashboard, /id="gc-total"/);
  assert.match(dashboard, /GoatCounter/);
  assert.match(dashboard, /gc\.reason === "not_configured"/);
  assert.match(dashboard, /gc-content/);
  assert.match(dashboard, /renderGoatCounter/);
  assert.equal(dashboard.includes("GoatCounter panel below"), false);
  assert.equal(dashboard.includes("下方 GoatCounter 面板"), false);
  assert.match(dashboard, /target="_blank" rel="noopener noreferrer"/);
  assert.equal(dashboard.includes("gc-api-secret"), false);
  assert.equal(/localStorage\.(getItem|setItem)\("colophon\.statsKey"/.test(dashboard), false);
});

test("admin dashboard renders GoatCounter states and ignores stale out-of-order range responses", async () => {
  const vm = await import("node:vm");
  const html = readFileSync(new URL("../admin/stats/index.html", import.meta.url), "utf8");
  const matches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const script = matches[matches.length - 1]?.[1] ?? "";
  assert.ok(script.includes("function renderGoatCounter"));
  class FakeClassList {
    private values = new Set<string>();
    add(...names: string[]) { names.forEach((n) => this.values.add(n)); }
    remove(...names: string[]) { names.forEach((n) => this.values.delete(n)); }
    toggle(name: string, force?: boolean) {
      const next = force === undefined ? !this.values.has(name) : force;
      if (next) this.values.add(name);
      else this.values.delete(name);
      return next;
    }
    contains(name: string) { return this.values.has(name); }
  }
  class FakeElement {
    id: string;
    tagName: string;
    className = "";
    classList = new FakeClassList();
    children: FakeElement[] = [];
    listeners: Record<string, Array<(event: Record<string, unknown>) => void>> = {};
    attrs: Record<string, string> = {};
    dataset: Record<string, string> = {};
    style: Record<string, string> = {};
    value = "";
    href = "";
    private text = "";
    constructor(id = "", tag = "div") { this.id = id; this.tagName = tag.toUpperCase(); }
    get firstChild() { return this.children[0] ?? null; }
    appendChild(child: FakeElement) { this.children.push(child); return child; }
    removeChild(child: FakeElement) { const index = this.children.indexOf(child); if (index >= 0) this.children.splice(index, 1); return child; }
    get textContent() { return this.text; }
    set textContent(value: string) { this.text = String(value); }
    setAttribute(key: string, value: string) { this.attrs[key] = String(value); }
    getAttribute(key: string) { return this.attrs[key] ?? null; }
    addEventListener(type: string, handler: (event: Record<string, unknown>) => void) {
      (this.listeners[type] ??= []).push(handler);
    }
    focus() {}
  }
  const elements = new Map<string, FakeElement>();
  const getEl = (id: string) => {
    if (!elements.has(id)) elements.set(id, new FakeElement(id));
    return elements.get(id)!;
  };
  // Mirror the initial hidden state from the markup.
  getEl("dashboard-view").classList.add("hidden");
  getEl("gc-content").classList.add("hidden");
  const ranges = ["7", "30", "90"].map((days) => {
    const button = new FakeElement("", "button");
    button.className = "btn range-btn";
    button.setAttribute("data-days", days);
    button.setAttribute("aria-pressed", days === "30" ? "true" : "false");
    return button;
  });
  const langToggle = new FakeElement("", "button");
  const themeToggle = new FakeElement("", "button");
  const doc = {
    documentElement: new FakeElement("html", "html"),
    getElementById: (id: string) => getEl(id),
    querySelectorAll: (selector: string) => {
      if (selector === ".range-btn") return ranges;
      return [];
    },
    querySelector: (selector: string) => {
      if (selector === "[data-lang-toggle]") return langToggle;
      if (selector === "[data-theme-toggle]") return themeToggle;
      return null;
    },
    createElement: (tag: string) => new FakeElement("", tag),
  };
  const storage = () => {
    const data = new Map<string, string>();
    return {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => { data.set(key, value); },
      removeItem: (key: string) => { data.delete(key); },
    };
  };
  const fetchCalls: Array<{ days: string; credentials: RequestCredentials | undefined; resolve: (response: Response) => void }> = [];
  const fetchImpl = (input: string | URL | Request, init?: RequestInit) => {
    const days = new URL(String(input), "https://colophonapp.pages.dev").searchParams.get("days") ?? "";
    return new Promise<Response>((resolve) => fetchCalls.push({ days, credentials: init?.credentials, resolve }));
  };
  const session = storage();
  const context = vm.createContext({
    document: doc,
    window: { matchMedia: () => ({ matches: false }) },
    navigator: { language: "zh-CN" },
    localStorage: storage(),
    sessionStorage: session,
    location: { search: "", origin: "https://colophonapp.pages.dev", pathname: "/admin/stats/", assign() {} },
    history: { state: null, replaceState() {} },
    URLSearchParams,
    fetch: fetchImpl,
  });
  vm.runInContext(script, context);
  const flush = async () => {
    for (let i = 0; i < 8; i += 1) await Promise.resolve();
    await new Promise<void>((resolve) => setImmediate(resolve));
  };
  const report = (days: number, gc: Record<string, unknown>) => ({
    generatedAt: "2026-12-21T04:00:00.000Z",
    days,
    landing: { views: 1, daily: [{ day: "2026-12-21", views: 1, uv: 1 }] },
    app: { opens: 1, daily: [{ day: "2026-12-21", opens: 1, uv: 1 }], routes: [{ route: "overview", views: 1, uv: 1 }] },
    sites: { created: 1, creators: 1, retainedCreators: 1, daily: [], bySource: [{ source: "app", created: 1 }], allTime: { created: 1 } },
    goatcounter: {
      configured: true,
      available: true,
      code: "colophonapp",
      dashboardUrl: "https://colophonapp.goatcounter.com",
      total: 0,
      daily: [],
      pages: [],
      refs: [],
      browsers: [],
      systems: [],
      locations: [],
      languages: [],
      ...gc,
    },
  });
  await flush();
  assert.equal(fetchCalls.length, 1);
  assert.equal(fetchCalls[0]!.days, "30");
  assert.equal(fetchCalls[0]!.credentials, "same-origin");
  // Start a 7-day request while 30-day request is still pending.
  ranges[0]!.listeners.click?.[0]?.({});
  await flush();
  assert.equal(fetchCalls.length, 2);
  assert.equal(fetchCalls[1]!.days, "7");
  fetchCalls[1]!.resolve(new Response(JSON.stringify(report(7, {
    total: 7,
    pages: [{ path: "/app/notes", title: "Notes", count: 7 }],
    languages: [{ name: "Chinese", count: 7 }],
  })), { status: 200 }));
  await flush();
  assert.equal(getEl("gc-content").classList.contains("hidden"), false);
  assert.equal(getEl("gc-total").textContent, "7");
  assert.equal(getEl("stat-retained-creators").textContent, "1");
  assert.equal(ranges[0]!.getAttribute("aria-pressed"), "true");
  assert.equal(ranges[1]!.getAttribute("aria-pressed"), "false");
  assert.equal(getEl("gc-pages-body").children[0]?.children[0]?.textContent, "/app/notes");
  // The older 30-day response must not overwrite the newer 7-day view.
  fetchCalls[0]!.resolve(new Response(JSON.stringify(report(30, { total: 30 })), { status: 200 }));
  await flush();
  assert.equal(getEl("gc-total").textContent, "7");
  assert.equal(ranges[0]!.getAttribute("aria-pressed"), "true");

  // A not-configured response hides the panel body and shows its localized status.
  getEl("refresh-btn").listeners.click?.[0]?.({});
  await flush();
  assert.equal(fetchCalls.length, 3);
  fetchCalls[2]!.resolve(new Response(JSON.stringify(report(7, { configured: false, available: false, reason: "not_configured", total: null })), { status: 200 }));
  await flush();
  assert.equal(getEl("gc-content").classList.contains("hidden"), true);
  assert.match(getEl("gc-status").textContent, /尚未配置只读 API token/);

  getEl("refresh-btn").listeners.click?.[0]?.({});
  await flush();
  assert.equal(fetchCalls.length, 4);
  fetchCalls[3]!.resolve(new Response(JSON.stringify(report(7, { available: false, reason: "unavailable", total: null })), { status: 200 }));
  await flush();
  assert.equal(getEl("gc-content").classList.contains("hidden"), true);
  assert.match(getEl("gc-status").textContent, /暂时无法读取/);
});
