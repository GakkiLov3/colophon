import assert from "node:assert/strict";
import test from "node:test";
import {
  INCIDENT_LABEL,
  INCIDENT_PREFIX,
  buildFailureBody,
  probeSite,
  runAlerts,
} from "../../scripts/healthcheck-lib.mjs";

const HEALTHY_PAGES: Record<string, string> = {
  "/": "<!doctype html><title>Colophon</title>",
  "/app/": '<!doctype html><div id="root"></div><script src="/assets/app-XXXX.js"></script>',
  "/changelog.json": JSON.stringify([{ id: "1.0.0", version: "1.0.0" }]),
};

function siteFetch(pages: Record<string, string> = HEALTHY_PAGES, statuses: Record<string, number> = {}) {
  return async (url: string | URL | Request) => {
    const pathname = new URL(String(url)).pathname;
    const status = statuses[pathname] ?? (pathname in pages ? 200 : 404);
    const body = pages[pathname] ?? "";
    return {
      status,
      ok: status >= 200 && status < 300,
      headers: { get: () => "text/html" },
      text: async () => body,
    } as unknown as Response;
  };
}

type ApiCall = { method: string; path: string; body: unknown };

function makeGitHubApi({
  openIssues = [] as { number: number; title: string; labels?: { name: string }[]; pull_request?: object }[],
  labelStatus = 200,
} = {}) {
  const calls: ApiCall[] = [];
  const fetchImpl = async (url: string | URL | Request, init?: RequestInit) => {
    const parsed = new URL(String(url));
    const method = String(init?.method ?? "GET").toUpperCase();
    const path = `${parsed.pathname}${parsed.search}`;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body });
    const respond = (status: number, data: unknown) =>
      ({
        status,
        ok: status >= 200 && status < 300,
        json: async () => data,
        text: async () => JSON.stringify(data),
      }) as unknown as Response;

    if (method === "GET" && path.startsWith("/repos/test/repo/issues?")) return respond(200, openIssues);
    if (method === "GET" && path === `/repos/test/repo/labels/${INCIDENT_LABEL}`) {
      return respond(labelStatus, labelStatus === 200 ? { name: INCIDENT_LABEL } : { message: "Not Found" });
    }
    if (method === "POST" && path === "/repos/test/repo/labels") return respond(201, { name: INCIDENT_LABEL });
    if (method === "POST" && path === "/repos/test/repo/issues") {
      return respond(201, { number: 42, html_url: "https://github.com/test/repo/issues/42" });
    }
    if (method === "POST" && /^\/repos\/test\/repo\/issues\/\d+\/comments$/.test(path)) {
      return respond(201, { id: 1 });
    }
    if (method === "PATCH" && /^\/repos\/test\/repo\/issues\/\d+$/.test(path)) {
      return respond(200, { number: 7, state: "closed" });
    }
    return respond(404, { message: `unexpected ${method} ${path}` });
  };
  return { calls, fetchImpl };
}

const alertArgs = { repo: "test/repo", token: "test-token", apiBase: "https://api.github.test" };

test("probeSite reports all three paths healthy with status and timing", async () => {
  const results = await probeSite({ baseUrl: "https://site.test", fetchImpl: siteFetch() });
  assert.equal(results.length, 3);
  assert.equal(results.every((result: { ok: boolean }) => result.ok), true);
  for (const result of results) {
    assert.equal(result.status, 200);
    assert.equal(typeof result.durationMs, "number");
    assert.match(result.detail, /200/);
  }
});

test("all healthy probes leave existing issues untouched and create nothing", async () => {
  const results = await probeSite({ baseUrl: "https://site.test", fetchImpl: siteFetch() });
  const api = makeGitHubApi();
  const alert = await runAlerts({ results, baseUrl: "https://site.test", ...alertArgs, fetchImpl: api.fetchImpl });
  assert.equal(alert.healthy, true);
  assert.deepEqual(alert.actions, []);
  assert.deepEqual(api.calls.map((call) => `${call.method} ${call.path}`), [
    "GET /repos/test/repo/issues?state=open&labels=incident&per_page=100",
  ]);
});

test("failing check creates an [Incident] issue with the incident label and failed details", async () => {
  const results = await probeSite({
    baseUrl: "https://site.test",
    fetchImpl: siteFetch(HEALTHY_PAGES, { "/app/": 503 }),
  });
  const api = makeGitHubApi({ labelStatus: 404 });
  const alert = await runAlerts({ results, baseUrl: "https://site.test", ...alertArgs, fetchImpl: api.fetchImpl });
  assert.equal(alert.healthy, false);
  const labelCreate = api.calls.find((call) => call.method === "POST" && call.path === "/repos/test/repo/labels");
  assert.ok(labelCreate, "expected missing incident label to be created");
  const created = api.calls.find((call) => call.method === "POST" && call.path === "/repos/test/repo/issues");
  assert.ok(created, "expected incident issue to be created");
  const payload = created.body as { title: string; body: string; labels: string[] };
  assert.ok(payload.title.startsWith(INCIDENT_PREFIX));
  assert.deepEqual(payload.labels, [INCIDENT_LABEL]);
  assert.match(payload.body, /Failed checks \(1\)/);
  assert.match(payload.body, /- app \(\/app\/\): HTTP 503/);
  assert.equal(alert.issueUrl, "https://github.com/test/repo/issues/42");
});

test("existing open incident receives a comment instead of a duplicate issue", async () => {
  const results = await probeSite({ baseUrl: "https://site.test", fetchImpl: siteFetch(HEALTHY_PAGES, { "/": 500 }) });
  const api = makeGitHubApi({
    openIssues: [{ number: 7, title: "[Incident] Production health check failing", labels: [{ name: "incident" }] }],
  });
  const alert = await runAlerts({ results, baseUrl: "https://site.test", ...alertArgs, fetchImpl: api.fetchImpl });
  assert.equal(alert.incident, 7);
  assert.ok(api.calls.some((call) => call.method === "POST" && call.path === "/repos/test/repo/issues/7/comments"));
  assert.ok(!api.calls.some((call) => call.method === "POST" && call.path === "/repos/test/repo/issues"));
  assert.ok(alert.actions.some((action: { action: string }) => action.action === "comment-incident"));
});

test("recovery comments on and closes the open incident", async () => {
  const results = await probeSite({ baseUrl: "https://site.test", fetchImpl: siteFetch() });
  const api = makeGitHubApi({
    openIssues: [{ number: 7, title: "[Incident] Production health check failing", labels: [{ name: "incident" }] }],
  });
  const alert = await runAlerts({ results, baseUrl: "https://site.test", ...alertArgs, fetchImpl: api.fetchImpl });
  assert.equal(alert.healthy, true);
  const comment = api.calls.find((call) => call.method === "POST" && call.path === "/repos/test/repo/issues/7/comments");
  assert.ok(comment);
  assert.match((comment.body as { body: string }).body, /Recovered: all 3 health checks passed/);
  const close = api.calls.find((call) => call.method === "PATCH" && call.path === "/repos/test/repo/issues/7");
  assert.deepEqual(close?.body, { state: "closed" });
  assert.deepEqual(alert.actions.map((action: { action: string }) => action.action), ["comment-recovery", "close-incident"]);
});

test("simulate_failure forces a clearly marked synthetic failure even when production is healthy", async () => {
  const results = await probeSite({ baseUrl: "https://site.test", fetchImpl: siteFetch(), simulateFailure: true });
  assert.equal(results.every((result: { ok: boolean }) => result.ok), false);
  const simulated = results.find((result: { simulated?: boolean }) => result.simulated);
  assert.ok(simulated);
  assert.equal(simulated.ok, false);
  assert.match(simulated.detail, /simulated failure/);
  assert.match(simulated.detail, /not a production outage/);
  const body = buildFailureBody({ results, baseUrl: "https://site.test", now: new Date("2026-12-30T00:00:00Z") });
  assert.match(body, /Drill:/);
  assert.match(body, /simulated-failure/);
});

test("dry-run plans actions without calling the GitHub API", async () => {
  let called = 0;
  const forbidden = async () => {
    called += 1;
    throw new Error("GitHub API must not be called in dry-run");
  };
  const failing = await probeSite({ baseUrl: "https://site.test", fetchImpl: siteFetch(HEALTHY_PAGES, { "/": 500 }) });
  const failurePlan = await runAlerts({ results: failing, baseUrl: "https://site.test", ...alertArgs, fetchImpl: forbidden, dryRun: true });
  assert.equal(failurePlan.dryRun, true);
  assert.ok(failurePlan.actions.some((action: { action: string }) => action.action === "create-or-update-incident"));
  assert.match(failurePlan.actions.map((action: { detail: string }) => action.detail).join("\n"), /landing/);

  const healthy = await probeSite({ baseUrl: "https://site.test", fetchImpl: siteFetch() });
  const healthyPlan = await runAlerts({ results: healthy, baseUrl: "https://site.test", ...alertArgs, fetchImpl: forbidden, dryRun: true });
  assert.equal(healthyPlan.dryRun, true);
  assert.ok(healthyPlan.actions.some((action: { action: string }) => action.action === "recover-if-open"));
  assert.equal(called, 0);
});

test("network failures during probing produce a failed check with diagnostics", async () => {
  const results = await probeSite({
    baseUrl: "https://site.test",
    fetchImpl: async () => {
      throw new Error("connect ECONNREFUSED");
    },
  });
  assert.equal(results.length, 3);
  assert.equal(results.every((result: { ok: boolean }) => !result.ok), true);
  assert.match(results[0]!.detail, /network error: connect ECONNREFUSED/);
  assert.equal(results[0]!.status, 0);
});
