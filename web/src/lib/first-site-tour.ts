import { tourStartGate } from "./tour.ts";

/** 首次建站自动导览与 `?signin=1` URL 清理的纯逻辑：不读取 DOM / 存储，便于单测。 */

export interface SetupCreatedInfo {
  owner: string;
  repo: string;
  hadSite: boolean;
}

export interface FirstTourIntent {
  key: string;
  since: number;
}

export interface AutoFirstTourInput {
  intentKey: string | null;
  currentSiteKey: string;
  phase: string;
  tabLockStatus: string;
  busy: string;
  hasConflict: boolean;
  hasRemoteUpdate: boolean;
  tourStatus: string;
  systemOverlayPresent: boolean;
}

/** 仅纯首建（创建前没有站点）登记自动导览意图；返回归一化的小写 `owner/repo`。 */
export function firstTourSiteKey(info: SetupCreatedInfo): string | null {
  if (info.hadSite) return null;
  const owner = info.owner.trim();
  const repo = info.repo.trim();
  if (!owner || !repo) return null;
  return `${owner}/${repo}`.toLowerCase();
}

/** 自动导览只在目标站点已就绪、租约 active、空闲、无冲突/远端更新、无系统弹窗且导览 idle 时启动。 */
export function shouldAutoStartFirstTour(input: AutoFirstTourInput): boolean {
  if (!input.intentKey || !input.currentSiteKey) return false;
  if (input.intentKey.toLowerCase() !== input.currentSiteKey.toLowerCase()) return false;
  if (input.tourStatus !== "idle" || input.systemOverlayPresent) return false;
  return tourStartGate({
    phase: input.phase,
    hasSite: true,
    tabLockStatus: input.tabLockStatus,
    busy: input.busy,
    hasConflict: input.hasConflict,
    hasRemoteUpdate: input.hasRemoteUpdate,
  }).ok;
}

/** 预览步骤判断：最新一次工作流运行尚未成功完成时，提示首建可能仍在进行。 */
export function hasSuccessfulSiteBuild(
  run: { status: string; conclusion?: string | null } | null | undefined,
): boolean {
  return run?.status === "completed" && run.conclusion === "success";
}

/** 从 URL 中移除全部 `signin` 参数，保留路径、其它 query 参数与 hash；接受绝对或相对地址。 */
export function stripSigninFromUrl(href: string): string {
  const url = new URL(href, "https://colophon.local");
  url.searchParams.delete("signin");
  return `${url.pathname}${url.search}${url.hash}`;
}

export interface SigninIntentState {
  intent: boolean;
  started: boolean;
}

/**
 * `?signin=1` 意图状态机：仅在登录页且未消费时触发一次 `app.login()`；
 * 一旦进入工作台或建站流程（ready / setup），URL 上的登录意图立即作废，
 * 保证同一次 SPA 会话内随后退出登录不会被自动拉回 GitHub 授权。
 */
export function advanceSigninIntent(
  state: SigninIntentState,
  phase: string,
): { state: SigninIntentState; trigger: boolean } {
  if (phase === "ready" || phase === "setup") {
    return state.intent ? { state: { intent: false, started: state.started }, trigger: false } : { state, trigger: false };
  }
  if (phase === "login" && state.intent && !state.started) {
    return { state: { intent: false, started: true }, trigger: true };
  }
  return { state, trigger: false };
}
