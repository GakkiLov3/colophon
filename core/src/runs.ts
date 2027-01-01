import { GitHub, repoApiPath } from "./github";
import { CoreError } from "./errors";
import type { RunInfo } from "./types";

interface RawRun {
  id: number;
  status: string;
  conclusion: string | null;
  created_at: string;
  updated_at: string;
  html_url: string;
  head_branch: string | null;
  head_sha: string;
  path?: string;
  name?: string;
}

const STATUS: Record<string, RunInfo["status"]> = {
  queued: "queued",
  requested: "queued",
  waiting: "queued",
  pending: "queued",
  in_progress: "in_progress",
  completed: "completed",
};

function normalizeConclusion(raw: string | null): RunInfo["conclusion"] {
  if (raw === "success" || raw === "failure" || raw === "cancelled" || raw === "skipped") return raw;
  if (raw === "timed_out" || raw === "startup_failure" || raw === "action_required" || raw === "stale") {
    return "failure";
  }
  return null;
}

function mapRun(raw: RawRun): RunInfo {
  return {
    id: raw.id,
    status: STATUS[raw.status] ?? "unknown",
    conclusion: normalizeConclusion(raw.conclusion),
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    url: raw.html_url,
    branch: raw.head_branch ?? "",
    sha: raw.head_sha,
  };
}

const DEPLOY_WORKFLOW_TTL_MS = 10 * 60 * 1000;
const MAX_DEPLOY_WORKFLOW_CACHE = 200;
const deployWorkflowCache = new Map<string, { id: number; at: number }>();

function deployCacheKey(gh: GitHub, owner: string, repo: string): string {
  return `${gh.baseUrl}|${owner}/${repo}`.toLowerCase();
}

async function resolveDeployWorkflowId(gh: GitHub, owner: string, repo: string): Promise<number | null> {
  const key = deployCacheKey(gh, owner, repo);
  const cached = deployWorkflowCache.get(key);
  if (cached !== undefined && Date.now() - cached.at < DEPLOY_WORKFLOW_TTL_MS) return cached.id;
  if (cached !== undefined) deployWorkflowCache.delete(key);
  try {
    const data = await gh.request<{ workflows?: { id: number; name?: string; path?: string }[] } | null>(
      "GET",
      `${repoApiPath(owner, repo)}/actions/workflows?per_page=100`,
    );
    const workflows = Array.isArray(data?.workflows) ? data.workflows : [];
    const deploy =
      workflows.find((workflow) => /(?:^|\/)deploy\.ya?ml$/i.test(workflow.path ?? "")) ??
      workflows.find((workflow) => /deploy|github pages/i.test(`${workflow.name ?? ""} ${workflow.path ?? ""}`));
    if (deploy && typeof deploy.id === "number") {
      if (deployWorkflowCache.size >= MAX_DEPLOY_WORKFLOW_CACHE) {
        const oldest = deployWorkflowCache.keys().next().value;
        if (oldest !== undefined) deployWorkflowCache.delete(oldest);
      }
      deployWorkflowCache.set(key, { id: deploy.id, at: Date.now() });
      return deploy.id;
    }
  } catch {
    // 目录不可读 / 测试 stub 没有该端点时退回不区分 workflow 的旧行为；真正限流或网络错误会在下面的 runs 请求中暴露。
  }
  return null;
}

function runsEndpoint(workflowId: number | null): string {
  return workflowId === null ? "actions/runs" : `actions/workflows/${workflowId}/runs`;
}

/** 工作流目录不可用时退回全仓库 runs，但必须只接受部署 workflow，不能把 CI / lint 状态当成发布状态。 */
function isDeployRun(raw: RawRun): boolean {
  const filePath = (raw.path ?? "").trim();
  const name = (raw.name ?? "").trim();
  if (!filePath && !name) return true; // 兼容不返回路径的旧接口 / 测试桩；真实 GitHub API 两者都有
  // 与 resolveDeployWorkflowId 保持同一判定：部署 workflow 可能叫 pages.yml，但名称是 "Deploy to GitHub Pages"。
  return /(?:^|\/)deploy\.ya?ml$/i.test(filePath) || /deploy|github pages/i.test(`${name} ${filePath}`);
}

async function fetchWorkflowRuns(
  gh: GitHub,
  owner: string,
  repo: string,
  buildQuery: (workflowId: number | null) => URLSearchParams,
): Promise<{ workflowId: number | null; data: { workflow_runs: RawRun[] } }> {
  const key = deployCacheKey(gh, owner, repo);
  let workflowId = await resolveDeployWorkflowId(gh, owner, repo);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const query = buildQuery(workflowId);
    try {
      const data = await gh.request<{ workflow_runs?: RawRun[] } | null>(
        "GET",
        `${repoApiPath(owner, repo)}/${runsEndpoint(workflowId)}?${query.toString()}`,
      );
      return { workflowId, data: { workflow_runs: Array.isArray(data?.workflow_runs) ? data.workflow_runs : [] } };
    } catch (error) {
      // 缓存的 workflow id 可能已被删除重建（runs 端点 404）；主动失效并重新解析一次。
      if (attempt === 0 && workflowId !== null && error instanceof CoreError && error.code === "not_found") {
        deployWorkflowCache.delete(key);
        workflowId = await resolveDeployWorkflowId(gh, owner, repo);
        continue;
      }
      throw error;
    }
  }
  throw new CoreError("unknown", "无法解析部署 workflow。");
}

export async function getLatestRun(
  gh: GitHub,
  owner: string,
  repo: string,
  branch?: string,
): Promise<RunInfo | null> {
  const { workflowId, data } = await fetchWorkflowRuns(gh, owner, repo, (wid) => {
    const query = new URLSearchParams({ per_page: wid === null ? "20" : "1" });
    if (branch) query.set("branch", branch);
    return query;
  });
  const runs = Array.isArray(data.workflow_runs) ? data.workflow_runs : [];
  const first = workflowId === null ? runs.find(isDeployRun) : runs[0];
  return first ? mapRun(first) : null;
}

/**
 * 读取站点的最近发布：优先当前 HEAD 的 run，再退回最新 run。
 * Actions 列表在刚提交后可能短暂先返回上一条 commit 的 run；若直接采用会把旧 run 当成新发布。
 */
export async function getLatestRunForHead(
  gh: GitHub,
  owner: string,
  repo: string,
  branch: string | undefined,
  headSha: string,
): Promise<RunInfo | null> {
  const latest = await getLatestRun(gh, owner, repo, branch).catch(() => null);
  if (latest?.sha === headSha) return latest;
  const headRun = await getRunForCommit(gh, owner, repo, headSha).catch(() => null);
  return headRun ?? latest;
}

export async function getRun(gh: GitHub, owner: string, repo: string, runId: number): Promise<RunInfo> {
  const raw = await gh.request<RawRun | null>("GET", `${repoApiPath(owner, repo)}/actions/runs/${runId}`);
  if (!raw || typeof raw.id !== "number") throw new CoreError("unknown", "读不到构建运行信息。");
  return mapRun(raw);
}

/** 重新运行一次失败构建里失败的 job；GitHub 复用同一个 run id，状态会回到 queued。 */
export async function rerunFailedJobs(
  gh: GitHub,
  owner: string,
  repo: string,
  runId: number,
): Promise<void> {
  await gh.request<unknown>(
    "POST",
    `${repoApiPath(owner, repo)}/actions/runs/${runId}/rerun-failed-jobs`,
  );
}

export interface ListRunsOptions {
  branch?: string;
  limit?: number;
}

/** 最近的部署构建（新→旧），给失败自救判断历史提交是否成功构建。 */
export async function listRuns(
  gh: GitHub,
  owner: string,
  repo: string,
  options?: ListRunsOptions,
): Promise<RunInfo[]> {
  const limit = Math.min(Math.max(options?.limit ?? 20, 1), 100);
  const { workflowId, data } = await fetchWorkflowRuns(gh, owner, repo, () => {
    const query = new URLSearchParams({ per_page: String(Math.min(100, Math.max(limit * 2, 20))) });
    if (options?.branch) query.set("branch", options.branch);
    return query;
  });
  const rawRuns = Array.isArray(data.workflow_runs) ? data.workflow_runs : [];
  const runs = workflowId === null ? rawRuns.filter(isDeployRun) : rawRuns;
  return runs.slice(0, limit).map(mapRun);
}

/**
 * 按 commit sha 找对应的构建。
 * 刚发布完时它还没出现在列表里，这是正常的——调用方要等。
 */
export async function getRunForCommit(
  gh: GitHub,
  owner: string,
  repo: string,
  commitSha: string,
): Promise<RunInfo | null> {
  const perPage = 50;
  for (let page = 1; page <= 10; page += 1) {
    const { workflowId, data } = await fetchWorkflowRuns(gh, owner, repo, (_wid) =>
      new URLSearchParams({ per_page: String(perPage), page: String(page), head_sha: commitSha }),
    );
    const rawRuns = Array.isArray(data.workflow_runs) ? data.workflow_runs : [];
    const runs = rawRuns.filter((run) => workflowId !== null || isDeployRun(run));
    const match = runs.find((run) => run.head_sha === commitSha);
    if (match) return mapRun(match);
    // 分页是否还有下一页取决于原始页长度；过滤掉同 SHA 的 CI / lint run 后变短并不代表已到末页。
    if (rawRuns.length < perPage) break;
  }
  return null;
}

export interface WaitForCommitRunAppearOptions {
  owner: string;
  repo: string;
  commitSha: string;
  intervalMs?: number;
  timeoutMs?: number;
}

/** 等这个 commit 的部署 run 出现在 Actions 列表里（不等它跑完）；查询失败或超时返回 null，不阻断调用方。 */
export async function waitForCommitRunAppear(
  gh: GitHub,
  options: WaitForCommitRunAppearOptions,
): Promise<RunInfo | null> {
  const interval = options.intervalMs ?? 1000;
  const deadline = Date.now() + (options.timeoutMs ?? 15_000);
  for (;;) {
    try {
      const run = await getRunForCommit(gh, options.owner, options.repo, options.commitSha);
      if (run) return run;
    } catch {
      return null;
    }
    const left = deadline - Date.now();
    if (left <= 0) return null;
    await new Promise((resolve) => setTimeout(resolve, Math.min(interval, left)));
  }
}

export interface WaitForCommitRunOptions {
  owner: string;
  repo: string;
  commitSha: string;
  intervalMs?: number;
  timeoutMs?: number;
  onUpdate?: (run: RunInfo) => void;
}

export interface WaitForRunResult {
  run: RunInfo;
  timedOut: boolean;
}

const MAX_CONSECUTIVE_RUN_ERRORS = 3;

/** 等这个 commit 对应的构建结束（先从列表里等它出现，再等它跑完） */
export async function waitForCommitRun(
  gh: GitHub,
  options: WaitForCommitRunOptions,
): Promise<WaitForRunResult> {
  const interval = options.intervalMs ?? 2000;
  const deadline = Date.now() + (options.timeoutMs ?? 300_000);

  let run: RunInfo | null = null;
  let failures = 0;
  while (!run && Date.now() < deadline) {
    try {
      run = await getRunForCommit(gh, options.owner, options.repo, options.commitSha);
      failures = 0;
    } catch (error) {
      failures += 1;
      if (failures >= MAX_CONSECUTIVE_RUN_ERRORS) throw error;
    }
    if (run) break;
    await sleep(interval);
  }
  if (!run) {
    throw new CoreError("unknown", "提交成功，但没等到构建开始，去 Actions 页面看一下。", {
      details: { commitSha: options.commitSha },
    });
  }
  try {
    options.onUpdate?.(run);
  } catch {
    // 回调属于调用方 UI/日志副作用，不能影响构建轮询。
  }

  failures = 0;
  while (run.status !== "completed" && Date.now() < deadline) {
    await sleep(interval);
    try {
      run = await getRun(gh, options.owner, options.repo, run.id);
      failures = 0;
      try {
        options.onUpdate?.(run);
      } catch {
        // ignore callback errors
      }
    } catch (error) {
      failures += 1;
      if (failures >= MAX_CONSECUTIVE_RUN_ERRORS) throw error;
      // 连续失败未达阈值：保留上一次已知状态继续等，不把瞬时网络波动误报成构建失败。
    }
  }

  return { run, timedOut: run.status !== "completed" };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface RunStep {
  number: number;
  name: string;
  status: RunInfo["status"];
  conclusion: RunInfo["conclusion"];
}

export interface RunJob {
  name: string;
  status: RunInfo["status"];
  conclusion: RunInfo["conclusion"];
  startedAt: string | null;
  completedAt: string | null;
  steps: RunStep[];
}

interface RawStep {
  number: number;
  name: string;
  status: string;
  conclusion: string | null;
}

interface RawJob {
  name: string;
  status: string;
  conclusion: string | null;
  started_at: string | null;
  completed_at: string | null;
  steps?: RawStep[];
}

export async function getRunJobs(
  gh: GitHub,
  owner: string,
  repo: string,
  runId: number,
): Promise<RunJob[]> {
  const data = await gh.request<{ jobs?: RawJob[] } | null>(
    "GET",
    `${repoApiPath(owner, repo)}/actions/runs/${runId}/jobs?per_page=100`,
  );
  const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
  return jobs.map((job) => ({
    name: job.name,
    status: STATUS[job.status] ?? "unknown",
    conclusion: normalizeConclusion(job.conclusion),
    startedAt: job.started_at,
    completedAt: job.completed_at,
    steps: (job.steps ?? []).map((step) => ({
      number: step.number,
      name: step.name,
      status: STATUS[step.status] ?? "unknown",
      conclusion: normalizeConclusion(step.conclusion),
    })),
  }));
}

export type RunStage = "queued" | "building" | "deploying" | "done" | "failed" | "cancelled";

/**
 * 把「build / deploy 两个 job」压成一个用户看得懂的阶段。
 * 顶层 run.status 会在 build 完成、deploy 排队时短暂回到 queued，别直接用它显示进度。
 */
export function runStage(run: RunInfo, jobs: RunJob[]): RunStage {
  if (run.status === "completed") {
    if (run.conclusion === "success") return "done";
    if (run.conclusion === "cancelled" || run.conclusion === "skipped") return "cancelled";
    return "failed";
  }
  const build = jobs.find((job) => /build/i.test(job.name));
  const deploy = jobs.find((job) => /deploy/i.test(job.name));
  if (deploy && deploy.status === "in_progress") return "deploying";
  if (build && build.status === "completed" && build.conclusion === "success") return "deploying";
  if (build && (build.status === "in_progress" || build.status === "completed")) return "building";
  return "queued";
}

export type StageId = "prepare" | "render" | "deploy";
export type StageState = "idle" | "run" | "ok" | "bad" | "dim";
export type FailureKind = "setup" | "install" | "build" | "deploy" | "generic";

export type StepKey =
  | "checkout"
  | "config"
  | "readConfig"
  | "node"
  | "pm"
  | "install"
  | "build"
  | "rewrite"
  | "pages"
  | "upload"
  | "deploy"
  | "other";

export interface StageStepItem {
  key: string;
  stage: StageId;
  stepKey: StepKey;
  state: "idle" | "run" | "ok" | "bad";
}

export interface StageSummary {
  id: StageId;
  state: StageState;
}

export interface RunStagesSummary {
  stages: [StageSummary, StageSummary, StageSummary];
  steps: StageStepItem[];
  failedStage: StageId | null;
  failedStepKey: StepKey | null;
  failureKind: FailureKind | null;
}

const STAGE_ORDER: Record<StageId, number> = { prepare: 0, render: 1, deploy: 2 };

/** 把原始 Actions 步骤名归到三个阶段之一，并映射到受控词条键；绝不暴露原始 shell 命令 */
export function classifyRunStep(
  jobName: string,
  stepName: string,
  afterRender = false,
  failed = false,
): { stage: StageId; stepKey: StepKey } | null {
  const lifecycle = /^Post\s/i.test(stepName) || /^(Set up job|Complete job)$/i.test(stepName);
  if (lifecycle && !failed) return null;

  const raw = stepName.replace(/^Post\s+/i, "").replace(/^Run\s+/, "").trim();
  if (/actions\/checkout/i.test(raw)) return { stage: "prepare", stepKey: "checkout" };
  if (/\.site\.json/.test(raw) && /^if\b/.test(raw)) return { stage: "prepare", stepKey: "config" };
  if (/node\s+-e\b/.test(raw)) return { stage: "prepare", stepKey: "readConfig" };
  if (/actions\/setup-node/i.test(raw)) return { stage: "prepare", stepKey: "node" };
  if (/action-setup|setup-bun/i.test(raw)) return { stage: "prepare", stepKey: "pm" };

  if (/^Install\b/i.test(raw)) return { stage: "render", stepKey: "install" };
  if (/^Build\b/i.test(raw)) return { stage: "render", stepKey: "build" };
  if (/rewrite\s+base/i.test(raw)) return { stage: "render", stepKey: "rewrite" };

  if (/configure-pages/i.test(raw)) return { stage: "deploy", stepKey: "pages" };
  if (/upload-pages-artifact/i.test(raw)) return { stage: "deploy", stepKey: "upload" };
  if (/deploy-pages/i.test(raw)) return { stage: "deploy", stepKey: "deploy" };

  if (/deploy/i.test(jobName)) return { stage: "deploy", stepKey: "other" };
  if (lifecycle) return { stage: "prepare", stepKey: "other" };
  if (/\b(install|build|rewrite)\b/i.test(raw) || afterRender) return { stage: "render", stepKey: "other" };
  return { stage: "prepare", stepKey: "other" };
}

function failureKindFor(stage: StageId, stepKey: StepKey): FailureKind {
  if (stepKey === "install") return "install";
  if (stepKey === "build" || stepKey === "rewrite") return "build";
  if (stepKey === "deploy" || stepKey === "upload" || stepKey === "pages" || stage === "deploy") return "deploy";
  if (stage === "prepare") return "setup";
  return "generic";
}

/** 把 GitHub Actions 的 jobs/steps 折叠成 准备 / 渲染 / 上线 三个阶段（部署成功即完成） */
export function summarizeRunStages(run: RunInfo, jobs: RunJob[]): RunStagesSummary {
  const rawSteps: (StageStepItem & { order: number })[] = [];
  const skippedRequired: Record<StageId, boolean> = { prepare: false, render: false, deploy: false };
  let seq = 0;

  for (let jobIndex = 0; jobIndex < jobs.length; jobIndex += 1) {
    const job = jobs[jobIndex]!;
    let seenRender = false;
    for (const step of job.steps) {
      const isFailed = step.conclusion === "failure";
      const classified = classifyRunStep(job.name, step.name, seenRender, isFailed);
      if (!classified) continue;
      if (classified.stage === "render") seenRender = true;
      if (step.conclusion === "skipped") {
        // pm 和 rewrite 是条件跳过步骤；其余步骤若被跳过说明该阶段未完整执行
        if (classified.stepKey !== "pm" && classified.stepKey !== "rewrite") {
          skippedRequired[classified.stage] = true;
        }
        continue;
      }
      const state: StageStepItem["state"] =
        step.conclusion === "failure"
          ? "bad"
          : step.conclusion === "success"
            ? "ok"
            : step.status === "in_progress"
              ? "run"
              : "idle";
      rawSteps.push({
        key: `${jobIndex}-${job.name}-${step.number}`,
        stage: classified.stage,
        stepKey: classified.stepKey,
        state,
        order: seq,
      });
      seq += 1;
    }
  }

  // 按阶段顺序（准备 → 渲染 → 上线）稳定排序，避免多 job 返回顺序颠倒
  const steps: StageStepItem[] = rawSteps
    .sort((a, b) => STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage] || a.order - b.order)
    .map(({ order: _order, ...item }) => item);

  const make = (p: StageState, r: StageState, d: StageState): [StageSummary, StageSummary, StageSummary] => [
    { id: "prepare", state: p },
    { id: "render", state: r },
    { id: "deploy", state: d },
  ];

  const stageSucceeded = (id: StageId): boolean => {
    const group = steps.filter((step) => step.stage === id);
    if (group.length === 0 || skippedRequired[id]) return false;
    if (!group.every((step) => step.state === "ok")) return false;
    if (id === "render") {
      return group.some((step) => step.stepKey === "build") || jobs.some((job) => /build/i.test(job.name) && job.conclusion === "success");
    }
    if (id === "deploy") {
      return group.some((step) => step.stepKey === "deploy") || jobs.some((job) => /deploy/i.test(job.name) && job.conclusion === "success");
    }
    return true;
  };

  // 成功结论优先于单步 continue-on-error，防止成功运行被标红
  if (run.status === "completed" && run.conclusion === "success") {
    return { stages: make("ok", "ok", "ok"), steps, failedStage: null, failedStepKey: null, failureKind: null };
  }

  if (run.status === "completed" && run.conclusion === "skipped") {
    return { stages: make("dim", "dim", "dim"), steps, failedStage: null, failedStepKey: null, failureKind: null };
  }

  const failed = steps.find((step) => step.state === "bad");
  if (failed) {
    const failedStage = failed.stage;
    const before = (id: StageId): StageState =>
      id === failedStage
        ? "bad"
        : STAGE_ORDER[id] < STAGE_ORDER[failedStage] && stageSucceeded(id)
          ? "ok"
          : "dim";
    return {
      stages: make(before("prepare"), before("render"), before("deploy")),
      steps,
      failedStage,
      failedStepKey: failed.stepKey,
      failureKind: failureKindFor(failedStage, failed.stepKey),
    };
  }

  if (run.status === "completed") {
    if (run.conclusion === "cancelled") {
      return {
        stages: make(
          stageSucceeded("prepare") ? "ok" : "dim",
          stageSucceeded("render") ? "ok" : "dim",
          stageSucceeded("deploy") ? "ok" : "dim",
        ),
        steps,
        failedStage: null,
        failedStepKey: null,
        failureKind: null,
      };
    }
    // run 结论是失败但无具体失败 step：若拿不到 jobs，用 generic 提示而不误怪准备阶段
    if (jobs.length === 0) {
      return {
        stages: make("bad", "dim", "dim"),
        steps,
        failedStage: "prepare",
        failedStepKey: null,
        failureKind: "generic",
      };
    }
    const deployJobFailed = jobs.some((job) => /deploy/i.test(job.name) && job.conclusion === "failure");
    const renderTouched = steps.some((step) => step.stage === "render" && step.state !== "idle");
    const failedStage: StageId = deployJobFailed ? "deploy" : renderTouched ? "render" : "prepare";
    const failureKind: FailureKind =
      failedStage === "deploy" ? "deploy" : failedStage === "render" ? "build" : "setup";
    const stateOf = (id: StageId): StageState =>
      id === failedStage
        ? "bad"
        : STAGE_ORDER[id] < STAGE_ORDER[failedStage] && stageSucceeded(id)
          ? "ok"
          : "dim";
    return {
      stages: make(stateOf("prepare"), stateOf("render"), stateOf("deploy")),
      steps,
      failedStage,
      failedStepKey: null,
      failureKind,
    };
  }

  // 进行中 / 排队中
  const buildJob = jobs.find((job) => /build/i.test(job.name));
  const deployJob = jobs.find((job) => /deploy/i.test(job.name));
  const deployStarted = deployJob?.status === "in_progress" || deployJob?.status === "completed";
  const hasDeployActivity =
    steps.some((step) => step.stage === "deploy" && (step.state === "run" || step.state === "ok")) ||
    deployStarted ||
    (buildJob?.status === "completed" && buildJob.conclusion === "success");
  if (hasDeployActivity) {
    return { stages: make("ok", "ok", "run"), steps, failedStage: null, failedStepKey: null, failureKind: null };
  }

  const hasRenderActivity = steps.some(
    (step) => step.stage === "render" && (step.state === "run" || step.state === "ok"),
  );
  if (hasRenderActivity) {
    return { stages: make("ok", "run", "idle"), steps, failedStage: null, failedStepKey: null, failureKind: null };
  }

  return { stages: make("run", "idle", "idle"), steps, failedStage: null, failedStepKey: null, failureKind: null };
}
