import type { RunInfo, RunJob, RunStage } from "@colophon/core";

export type PublishPollWarning = "no_run" | "poll_error" | "poll_timeout";

export interface PublishPollOptions {
  sha: string;
  getRunForCommit: (sha: string) => Promise<RunInfo | null>;
  getRun: (runId: number) => Promise<RunInfo>;
  getRunJobs: (runId: number) => Promise<RunJob[]>;
  stageOf: (run: RunInfo, jobs: RunJob[]) => RunStage;
  onProgress?: (progress: { stage: RunStage; run: RunInfo }) => void;
  isCancelled?: () => boolean;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  startTimeoutMs?: number;
  pollTimeoutMs?: number;
  intervalMs?: number;
  maxConsecutiveFailures?: number;
}

export interface PublishPollResult {
  run: RunInfo | null;
  stage?: RunStage;
  warning?: PublishPollWarning;
  cancelled: boolean;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * 发布提交成功后的 GitHub Actions 构建轮询：
 * - 查询初始 run 与 run 详情均容忍临时网络/限流错误（连续失败有上限）
 * - 总时长有 deadline，不会把 busy="publish" 永久卡住
 * - 提交已经成功，任何轮询失败都以 warning 返回，绝不抛错让上层误报“发布失败”
 */
export async function pollPublishRun(options: PublishPollOptions): Promise<PublishPollResult> {
  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? defaultSleep;
  const cancelled = () => options.isCancelled?.() ?? false;
  const startTimeoutMs = options.startTimeoutMs ?? 60_000;
  const pollTimeoutMs = options.pollTimeoutMs ?? 300_000;
  const intervalMs = options.intervalMs ?? 2500;
  const maxFailures = Math.max(1, options.maxConsecutiveFailures ?? 5);
  let stage: RunStage | undefined;
  let lastRun: RunInfo | null = null;
  const report = (run: RunInfo, jobs: RunJob[]) => {
    lastRun = run;
    stage = options.stageOf(run, jobs);
    options.onProgress?.({ stage, run });
  };

  let run: RunInfo | null = null;
  const startDeadline = now() + startTimeoutMs;
  while (!run) {
    if (cancelled()) return { run: lastRun, stage, cancelled: true };
    try {
      run = await options.getRunForCommit(options.sha);
    } catch {
      run = null;
    }
    if (run) break;
    if (now() >= startDeadline) return { run: null, cancelled: false, warning: "no_run" };
    await sleep(1500);
  }
  if (cancelled()) return { run, stage, cancelled: true };

  lastRun = run;
  let failures = 0;
  const pollDeadline = now() + pollTimeoutMs;
  let warning: PublishPollWarning | undefined;

  while (run.status !== "completed" && now() < pollDeadline) {
    if (cancelled()) return { run, stage, cancelled: true };
    let jobs: RunJob[] = [];
    try {
      jobs = await options.getRunJobs(run.id);
    } catch {
      jobs = [];
    }
    report(run, jobs);
    if (cancelled()) return { run, stage, cancelled: true };
    await sleep(intervalMs);
    if (cancelled()) return { run, stage, cancelled: true };
    let next: RunInfo | null = null;
    try {
      next = await options.getRun(run.id);
    } catch {
      next = null;
    }
    if (next) {
      run = next;
      lastRun = next;
      failures = 0;
    } else {
      failures += 1;
      if (failures >= maxFailures) {
        warning = "poll_error";
        break;
      }
    }
  }

  if (cancelled()) return { run, stage, cancelled: true };
  if (run.status !== "completed" && !warning) warning = "poll_timeout";

  let finalJobs: RunJob[] = [];
  try {
    finalJobs = await options.getRunJobs(run.id);
  } catch {
    finalJobs = [];
  }
  report(run, finalJobs);
  if (cancelled()) return { run: lastRun, stage, cancelled: true };
  return { run, stage, cancelled: false, ...(warning ? { warning } : {}) };
}
