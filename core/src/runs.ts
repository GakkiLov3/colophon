import { GitHub } from "./github";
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
}

const STATUS: Record<string, RunInfo["status"]> = {
  queued: "queued",
  requested: "queued",
  waiting: "queued",
  pending: "queued",
  in_progress: "in_progress",
  completed: "completed",
};

function mapRun(raw: RawRun): RunInfo {
  const conclusion = raw.conclusion;
  return {
    id: raw.id,
    status: STATUS[raw.status] ?? "unknown",
    conclusion:
      conclusion === "success" || conclusion === "failure" || conclusion === "cancelled" || conclusion === "skipped"
        ? conclusion
        : null,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    url: raw.html_url,
    branch: raw.head_branch ?? "",
    sha: raw.head_sha,
  };
}

export async function getLatestRun(
  gh: GitHub,
  owner: string,
  repo: string,
  branch?: string,
): Promise<RunInfo | null> {
  const query = new URLSearchParams({ per_page: "1" });
  if (branch) query.set("branch", branch);
  const data = await gh.request<{ workflow_runs: RawRun[] }>(
    "GET",
    `/repos/${owner}/${repo}/actions/runs?${query.toString()}`,
  );
  const [first] = data.workflow_runs;
  return first ? mapRun(first) : null;
}

export async function getRun(gh: GitHub, owner: string, repo: string, runId: number): Promise<RunInfo> {
  const raw = await gh.request<RawRun>("GET", `/repos/${owner}/${repo}/actions/runs/${runId}`);
  return mapRun(raw);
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
  const data = await gh.request<{ workflow_runs: RawRun[] }>(
    "GET",
    `/repos/${owner}/${repo}/actions/runs?per_page=20`,
  );
  const match = data.workflow_runs.find((run) => run.head_sha === commitSha);
  return match ? mapRun(match) : null;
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

/** 等这个 commit 对应的构建结束（先从列表里等它出现，再等它跑完） */
export async function waitForCommitRun(
  gh: GitHub,
  options: WaitForCommitRunOptions,
): Promise<WaitForRunResult> {
  const interval = options.intervalMs ?? 2000;
  const deadline = Date.now() + (options.timeoutMs ?? 300_000);

  let run = await getRunForCommit(gh, options.owner, options.repo, options.commitSha);
  while (!run && Date.now() < deadline) {
    await sleep(interval);
    run = await getRunForCommit(gh, options.owner, options.repo, options.commitSha);
  }
  if (!run) {
    throw new CoreError("unknown", "提交成功，但没等到构建开始，去 Actions 页面看一下。", {
      details: { commitSha: options.commitSha },
    });
  }
  options.onUpdate?.(run);

  while (run.status !== "completed" && Date.now() < deadline) {
    await sleep(interval);
    run = await getRun(gh, options.owner, options.repo, run.id);
    options.onUpdate?.(run);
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

const STEP_STATUS: Record<string, RunInfo["conclusion"]> = {
  success: "success",
  failure: "failure",
  cancelled: "cancelled",
  skipped: "skipped",
};

export async function getRunJobs(
  gh: GitHub,
  owner: string,
  repo: string,
  runId: number,
): Promise<RunJob[]> {
  const data = await gh.request<{ jobs: RawJob[] }>(
    "GET",
    `/repos/${owner}/${repo}/actions/runs/${runId}/jobs`,
  );
  return data.jobs.map((job) => ({
    name: job.name,
    status: STATUS[job.status] ?? "unknown",
    conclusion:
      job.conclusion === "success" || job.conclusion === "failure" || job.conclusion === "cancelled"
        ? job.conclusion
        : null,
    startedAt: job.started_at,
    completedAt: job.completed_at,
    steps: (job.steps ?? []).map((step) => ({
      number: step.number,
      name: step.name,
      status: STATUS[step.status] ?? "unknown",
      conclusion: step.conclusion ? STEP_STATUS[step.conclusion] ?? null : null,
    })),
  }));
}

export type RunStage = "queued" | "building" | "deploying" | "done" | "failed" | "cancelled";

/**
 * 把「build / deploy 两个 job」压成一个学生看得懂的阶段。
 * 顶层 run.status 会在 build 完成、deploy 排队时短暂回到 queued，别直接用它显示进度。
 */
export function runStage(run: RunInfo, jobs: RunJob[]): RunStage {
  if (run.status === "completed") {
    if (run.conclusion === "success") return "done";
    if (run.conclusion === "cancelled") return "cancelled";
    return "failed";
  }
  const build = jobs.find((job) => /build/i.test(job.name));
  const deploy = jobs.find((job) => /deploy/i.test(job.name));
  if (deploy && deploy.status === "in_progress") return "deploying";
  if (build && build.status === "completed" && build.conclusion === "success") return "deploying";
  if (build && (build.status === "in_progress" || build.status === "completed")) return "building";
  return "queued";
}
