import type { PublishEntry, RunInfo } from "@colophon/core";
import type { MessageKey } from "./i18n";

export type RecoveryUnavailable = "no-history" | "no-previous" | "cross-theme";
export type RecoveryStateReason = RecoveryUnavailable | "theme-switch" | "error";

export interface RecoveryCandidateState {
  /** 这份结果对应的失败提交 sha */
  sha: string | null;
  loading: boolean;
  previous: PublishEntry | null;
  unavailable: RecoveryStateReason | null;
}

export interface PreviousVersionOptions {
  /** 已知不可用 / 失败的提交 sha（会跳过） */
  failedShas?: Iterable<string>;
  /** 已知构建成功的提交 sha；提供后只从中选择（未提供时只排除 failedShas） */
  successfulShas?: Iterable<string>;
  /** 可选：读取某个历史条目对应的主题 id；未知返回 null/undefined 时不据此排除 */
  themeIdOf?: (entry: PublishEntry) => string | null | undefined;
  currentThemeId?: string | null;
}

export interface PreviousVersionSelection {
  entry: PublishEntry | null;
  reason: RecoveryUnavailable | null;
}

function shaKey(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/**
 * 从发布历史（新→旧）里找当前失败 HEAD 之前的上一可用版本：
 * 跳过失败提交、非 Colophon 提交、可选地限定为构建成功的提交，以及跨主题条目。
 * 纯函数：不触发任何网络请求，也不会自动回滚。
 */
export function findPreviousUsableVersion(
  entries: PublishEntry[],
  failedSha: string | null | undefined,
  options: PreviousVersionOptions = {},
): PreviousVersionSelection {
  const failedKey = shaKey(failedSha);
  if (!failedKey || entries.length === 0) return { entry: null, reason: "no-history" };
  const failedIndex = entries.findIndex((entry) => shaKey(entry.sha) === failedKey);
  if (failedIndex < 0) return { entry: null, reason: "no-history" };

  const failed = new Set<string>([failedKey]);
  for (const sha of options.failedShas ?? []) {
    const key = shaKey(sha);
    if (key) failed.add(key);
  }
  const requireSuccess = options.successfulShas !== undefined;
  const success = new Set<string>();
  for (const sha of options.successfulShas ?? []) {
    const key = shaKey(sha);
    if (key) success.add(key);
  }

  let sawCrossTheme = false;
  for (let index = failedIndex + 1; index < entries.length; index += 1) {
    const entry = entries[index];
    if (!entry) continue;
    const key = shaKey(entry.sha);
    if (!key || failed.has(key)) continue;
    if (requireSuccess && !success.has(key)) continue;
    if (entry.kind === "other") continue;
    const themeId = options.themeIdOf?.(entry);
    if (options.currentThemeId && themeId && themeId !== options.currentThemeId) {
      sawCrossTheme = true;
      continue;
    }
    return { entry, reason: null };
  }
  return { entry: null, reason: sawCrossTheme ? "cross-theme" : "no-previous" };
}

/** 失败/旧 run 是否已落后于当前 HEAD（不能再重跑或据此恢复旧版本）。 */
export function isStaleRun(run: RunInfo | null | undefined, headSha: string | null | undefined): boolean {
  return Boolean(run?.sha && headSha && run.sha !== headSha);
}

export function isFailedRun(run: RunInfo | null | undefined): boolean {
  return Boolean(run && run.status === "completed" && run.conclusion === "failure");
}

export function isSuccessfulRun(run: RunInfo | null | undefined): boolean {
  return Boolean(run && run.status === "completed" && run.conclusion === "success");
}

/** 构建成功的提交 sha 集合。 */
export function successfulRunShas(runs: RunInfo[]): Set<string> {
  const result = new Set<string>();
  for (const run of runs) {
    if (!isSuccessfulRun(run)) continue;
    const key = shaKey(run.sha);
    if (key) result.add(key);
  }
  return result;
}

/** 构建未成功（失败 / 取消 / 跳过）的提交 sha 集合。 */
export function unsuccessfulRunShas(runs: RunInfo[]): Set<string> {
  const result = new Set<string>();
  for (const run of runs) {
    if (run.status !== "completed") continue;
    if (run.conclusion === "success" || run.conclusion === null) continue;
    const key = shaKey(run.sha);
    if (key) result.add(key);
  }
  return result;
}

export interface ThemeSwitchRecord {
  siteKey: string;
  previousThemeId: string | null;
  previousThemeName: string | null;
  themeId: string;
  themeName: string | null;
  commitSha: string;
  run: RunInfo | null;
}

export interface ThemeFailureInfo {
  run: RunInfo;
  record: ThemeSwitchRecord;
}

/** 最近一次主题切换若对应当前 HEAD 且构建失败，返回失败信息；成功后或 HEAD 前进后不再提示。 */
export function activeThemeFailure(
  record: ThemeSwitchRecord | null | undefined,
  latestRun: RunInfo | null | undefined,
  headSha: string | null | undefined,
): ThemeFailureInfo | null {
  if (!record) return null;
  if (headSha && record.commitSha !== headSha) return null;
  let run = record.run;
  if (
    latestRun &&
    latestRun.sha === record.commitSha &&
    (!run || latestRun.updatedAt >= run.updatedAt)
  ) {
    run = latestRun;
  }
  if (!isFailedRun(run) || !run) return null;
  return { run, record };
}

/** 当前失败构建来自最近一次主题切换时，给出可切回的上一主题。 */
export function previousThemeForFailure(
  record: ThemeSwitchRecord | null | undefined,
  failedRun: RunInfo | null | undefined,
  currentThemeId: string | null | undefined,
): { themeId: string; name: string | null } | null {
  if (!record || !failedRun) return null;
  const previousId = (record.previousThemeId ?? "").trim();
  // “更新主题文件”复用了同一主题 id：没有可切回的上一主题，也不能把内容回退误标成换主题失败。
  if (!previousId || previousId === record.themeId) return null;
  const matches =
    (Boolean(failedRun.sha) && failedRun.sha === record.commitSha) ||
    Boolean(record.run && record.run.id === failedRun.id);
  if (!matches) return null;
  if (currentThemeId && previousId === currentThemeId) return null;
  return { themeId: previousId, name: record.previousThemeName };
}

/**
 * 从 Colophon 提交信息解析主题 id（apply / update / switch theme）。
 * 用于在恢复候选里跳过跨主题条目；无法解析的提交（普通发布、回退、手写提交）返回 null，不据此排除。
 */
export function themeIdFromCommitMessage(message: string | null | undefined): string | null {
  const line = String(message ?? "").trim().split(/\r?\n/)[0] ?? "";
  const match = line.match(/^colophon:\s+(?:switch theme to|apply theme|update theme)\s+([A-Za-z0-9][A-Za-z0-9._-]*)\s*$/i);
  return match?.[1] ?? null;
}

export type RecoveryErrorKind =
  | "unauthorized"
  | "forbidden"
  | "unprocessable"
  | "not_found"
  | "rate_limited"
  | "network"
  | "unknown";

export function classifyRecoveryError(error: unknown): RecoveryErrorKind {
  if (error && typeof error === "object") {
    const code = (error as { code?: unknown }).code;
    const status = (error as { status?: unknown }).status;
    if (code === "unauthorized" || status === 401) return "unauthorized";
    if (code === "rate_limited") return "rate_limited";
    if (code === "forbidden" || status === 403) return "forbidden";
    if (status === 422) return "unprocessable";
    if (code === "not_found" || status === 404) return "not_found";
    if (code === "network") return "network";
  }
  return "unknown";
}

export const RECOVERY_RETRY_ERROR_KEYS: Record<RecoveryErrorKind, MessageKey> = {
  unauthorized: "recovery.retryError.unauthorized",
  forbidden: "recovery.retryError.forbidden",
  unprocessable: "recovery.retryError.unprocessable",
  not_found: "recovery.retryError.notFound",
  rate_limited: "recovery.retryError.rateLimited",
  network: "recovery.retryError.network",
  unknown: "recovery.retryError.unknown",
};

export function recoveryErrorKey(kind: RecoveryErrorKind): MessageKey {
  return RECOVERY_RETRY_ERROR_KEYS[kind];
}

export const RECOVERY_UNAVAILABLE_KEYS: Record<RecoveryStateReason, MessageKey> = {
  "no-history": "recovery.noHistory",
  "no-previous": "recovery.noCandidate",
  "cross-theme": "recovery.crossThemeHint",
  "theme-switch": "recovery.themeSwitchHint",
  error: "recovery.loadFailed",
};
