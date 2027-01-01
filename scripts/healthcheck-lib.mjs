// Shared logic for scripts/healthcheck.mjs and web/test/healthcheck.test.ts.
// Probes production paths and drives the incident issue lifecycle through the GitHub REST API.

export const DEFAULT_BASE_URL = "https://colophonapp.pages.dev";
export const DEFAULT_TIMEOUT_MS = 15_000;
export const INCIDENT_PREFIX = "[Incident]";
export const INCIDENT_TITLE = "[Incident] Production health check failing";
export const INCIDENT_LABEL = "incident";
export const DEFAULT_API_BASE = "https://api.github.com";

export const PROBE_PATHS = [
  { name: "landing", path: "/" },
  { name: "app", path: "/app/" },
  { name: "changelog", path: "/changelog.json" },
];

export function describeFetchError(error) {
  const message = error instanceof Error ? error.message : String(error);
  const cause = error && typeof error === "object" ? error.cause : undefined;
  const code = cause && typeof cause === "object" && "code" in cause ? String(cause.code) : "";
  const causeMessage = cause instanceof Error ? cause.message : "";
  const detail = [message, code, causeMessage].filter(Boolean).join(" / ");
  if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
    return `request timed out (${detail})`;
  }
  return `network error: ${detail || "unknown failure"}`;
}

async function probeOne({ baseUrl, entry, fetchImpl, timeoutMs }) {
  const url = `${baseUrl}${entry.path}`;
  const startedAt = Date.now();
  try {
    const response = await fetchImpl(url, {
      redirect: "follow",
      headers: { "user-agent": "colophon-healthcheck/1.0" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await response.text();
    const status = response.status;
    const durationMs = Date.now() - startedAt;
    if (status !== 200) {
      return { name: entry.name, path: entry.path, ok: false, status, durationMs, detail: `HTTP ${status} (expected 200)` };
    }
    if (entry.name === "landing") {
      if (!text.includes("Colophon")) {
        return { name: entry.name, path: entry.path, ok: false, status, durationMs, detail: "200 but body does not contain Colophon" };
      }
      return { name: entry.name, path: entry.path, ok: true, status, durationMs, detail: "200, contains Colophon" };
    }
    if (entry.name === "app") {
      if (!text.includes('id="root"')) {
        return { name: entry.name, path: entry.path, ok: false, status, durationMs, detail: '200 but body is missing id="root"' };
      }
      return { name: entry.name, path: entry.path, ok: true, status, durationMs, detail: '200, contains id="root"' };
    }
    if (entry.name === "changelog") {
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        return { name: entry.name, path: entry.path, ok: false, status, durationMs, detail: "200 but body is not valid JSON" };
      }
      const entries = Array.isArray(data) ? data : Array.isArray(data?.entries) ? data.entries : null;
      const version = entries?.[0]?.version;
      if (!entries || entries.length === 0 || typeof version !== "string" || version.trim() === "") {
        return { name: entry.name, path: entry.path, ok: false, status, durationMs, detail: "JSON has no first entry version" };
      }
      return { name: entry.name, path: entry.path, ok: true, status, durationMs, detail: `200, first version ${version}` };
    }
    return { name: entry.name, path: entry.path, ok: true, status, durationMs, detail: "200" };
  } catch (error) {
    return {
      name: entry.name,
      path: entry.path,
      ok: false,
      status: 0,
      durationMs: Date.now() - startedAt,
      detail: describeFetchError(error),
    };
  }
}

export async function probeSite({
  baseUrl = DEFAULT_BASE_URL,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  simulateFailure = false,
} = {}) {
  const base = String(baseUrl).replace(/\/+$/, "");
  const results = await Promise.all(
    PROBE_PATHS.map((entry) => probeOne({ baseUrl: base, entry, fetchImpl, timeoutMs })),
  );
  if (simulateFailure) {
    results.push({
      name: "simulated-failure",
      path: "(drill)",
      ok: false,
      status: 0,
      durationMs: 0,
      simulated: true,
      detail: "simulated failure via --simulate-failure (drill only, not a production outage)",
    });
  }
  return results;
}

export function summarizeFailures(results) {
  return results
    .filter((result) => !result.ok)
    .map((result) => `- ${result.name} (${result.path}): ${result.detail}`);
}

export function buildFailureBody({ results, baseUrl, now = new Date() }) {
  const failed = results.filter((result) => !result.ok);
  const passed = results.filter((result) => result.ok);
  const lines = [
    `Automated health check against ${baseUrl} failed at ${now.toISOString()}.`,
    "",
    `Failed checks (${failed.length}):`,
    ...summarizeFailures(results),
    "",
    `Passing checks: ${passed.length}`,
  ];
  if (results.some((result) => result.simulated)) {
    lines.push(
      "",
      "> **Drill:** `simulate_failure` was enabled for this run. At least one failure is synthetic and does not mean production is down.",
    );
  }
  lines.push(
    "",
    "This issue is created and updated automatically by `.github/workflows/healthcheck.yml`. It is commented on and closed automatically once every check passes again.",
    "Platform status only: user sites published to GitHub Pages are hosted in each user's own repository and are not affected by Colophon platform availability.",
  );
  return lines.join("\n");
}

export function buildRecoveryComment({ results, baseUrl, now = new Date() }) {
  return [
    `Recovered: all ${results.length} health checks passed at ${now.toISOString()} (${baseUrl}).`,
    "",
    ...results.map((result) => `- ${result.name} (${result.path}): ${result.ok ? "ok" : "FAILED"} — ${result.detail}`),
  ].join("\n");
}

function githubHeaders(token) {
  return {
    accept: "application/vnd.github+json",
    authorization: `Bearer ${token}`,
    "x-github-api-version": "2022-11-28",
    "user-agent": "colophon-healthcheck/1.0",
  };
}

async function githubRequest({ fetchImpl, apiBase, token, route, method = "GET", body, allowNotFound = false }) {
  const url = `${apiBase}${route}`;
  const response = await fetchImpl(url, {
    method,
    headers: {
      ...githubHeaders(token),
      ...(body ? { "content-type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15_000),
  });
  if (allowNotFound && response.status === 404) return { status: 404, data: null };
  if (!response.ok) {
    let detail = "";
    try {
      detail = await response.text();
    } catch {
      detail = "";
    }
    throw new Error(`GitHub API ${method} ${route} failed with HTTP ${response.status}${detail ? `: ${detail.slice(0, 300)}` : ""}`);
  }
  if (response.status === 204) return { status: 204, data: null };
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { status: response.status, data };
}

export async function findOpenIncidents({ fetchImpl = fetch, apiBase = DEFAULT_API_BASE, token, repo }) {
  // GitHub 的 labels 过滤依赖搜索索引，演练中紧接着创建的 Issue 可能短暂查不到导致恢复 run 漏关；
  // 直接列出 open issues（分页）再在本地按标签 + 标题过滤，刚创建的 Issue 立即可见。
  const issues = [];
  for (let page = 1; page <= 10; page += 1) {
    const query = page === 1 ? "state=open&per_page=100" : `state=open&per_page=100&page=${page}`;
    const { data } = await githubRequest({
      fetchImpl,
      apiBase,
      token,
      route: `/repos/${repo}/issues?${query}`,
    });
    if (!Array.isArray(data) || data.length === 0) break;
    issues.push(...data);
    if (data.length < 100) break;
  }
  return issues.filter((issue) => {
    if (!issue || issue.pull_request) return false;
    if (typeof issue.title !== "string" || !issue.title.startsWith(INCIDENT_PREFIX)) return false;
    const labels = Array.isArray(issue.labels) ? issue.labels : [];
    return labels.some((label) => {
      const name = typeof label === "string" ? label : label?.name;
      return name === INCIDENT_LABEL;
    });
  });
}

export async function ensureIncidentLabel({ fetchImpl = fetch, apiBase = DEFAULT_API_BASE, token, repo }) {
  const existing = await githubRequest({
    fetchImpl,
    apiBase,
    token,
    route: `/repos/${repo}/labels/${encodeURIComponent(INCIDENT_LABEL)}`,
    allowNotFound: true,
  });
  if (existing.status !== 404) return { created: false };
  try {
    await githubRequest({
      fetchImpl,
      apiBase,
      token,
      route: `/repos/${repo}/labels`,
      method: "POST",
      body: {
        name: INCIDENT_LABEL,
        color: "d93f0b",
        description: "Automated production healthcheck incident",
      },
    });
    return { created: true };
  } catch (error) {
    // A concurrent run may have created the label already; 422 already_exists is harmless.
    if (error instanceof Error && error.message.includes("HTTP 422")) return { created: false };
    throw error;
  }
}

export async function runAlerts({
  results,
  baseUrl = DEFAULT_BASE_URL,
  repo = "",
  token = "",
  apiBase = DEFAULT_API_BASE,
  fetchImpl = fetch,
  dryRun = false,
  now = new Date(),
}) {
  const healthy = results.every((result) => result.ok);
  const failed = results.filter((result) => !result.ok);
  const actions = [];

  if (dryRun) {
    if (healthy) {
      actions.push({
        action: "recover-if-open",
        detail: "would comment recovery and close any open [Incident] issue (no API call in dry-run)",
      });
    } else {
      actions.push({
        action: "ensure-label",
        detail: `would ensure label "${INCIDENT_LABEL}" exists`,
      });
      actions.push({
        action: "create-or-update-incident",
        detail: `would create "[Incident]" issue if none is open, otherwise comment on it; failed: ${failed.map((r) => r.name).join(", ")}`,
      });
    }
    return { healthy, actions, dryRun: true };
  }

  const ctx = { fetchImpl, apiBase, token, repo };
  if (healthy) {
    const open = await findOpenIncidents(ctx);
    for (const issue of open) {
      await githubRequest({
        ...ctx,
        route: `/repos/${repo}/issues/${issue.number}/comments`,
        method: "POST",
        body: { body: buildRecoveryComment({ results, baseUrl, now }) },
      });
      actions.push({ action: "comment-recovery", issue: issue.number, detail: `commented recovery on #${issue.number}` });
      await githubRequest({
        ...ctx,
        route: `/repos/${repo}/issues/${issue.number}`,
        method: "PATCH",
        body: { state: "closed" },
      });
      actions.push({ action: "close-incident", issue: issue.number, detail: `closed #${issue.number}` });
    }
    return { healthy, actions, dryRun: false };
  }

  const label = await ensureIncidentLabel(ctx);
  if (label.created) actions.push({ action: "create-label", detail: `created label "${INCIDENT_LABEL}"` });
  const open = await findOpenIncidents(ctx);
  const body = buildFailureBody({ results, baseUrl, now });
  if (open.length > 0) {
    const issue = open[0];
    await githubRequest({
      ...ctx,
      route: `/repos/${repo}/issues/${issue.number}/comments`,
      method: "POST",
      body: { body },
    });
    actions.push({ action: "comment-incident", issue: issue.number, detail: `commented on existing incident #${issue.number}` });
    return { healthy, actions, dryRun: false, incident: issue.number };
  }
  const { data } = await githubRequest({
    ...ctx,
    route: `/repos/${repo}/issues`,
    method: "POST",
    body: { title: INCIDENT_TITLE, body, labels: [INCIDENT_LABEL] },
  });
  actions.push({
    action: "create-incident",
    issue: data?.number,
    detail: `created incident issue${data?.number ? ` #${data.number}` : ""}`,
  });
  return { healthy, actions, dryRun: false, incident: data?.number, issueUrl: data?.html_url };
}
