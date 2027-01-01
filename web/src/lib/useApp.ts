import { useCallback, useEffect, useRef, useState } from "react";
import {
  CoreError,
  GitHub,
  connectSite,
  createSite,
  getRepo,
  getRun,
  getRunForCommit,
  getRunJobs,
  getSite,
  getSiteActivity,
  postChanges,
  postTranslationPath,
  profileChange,
  projectChanges,
  projectTranslationPath,
  publish,
  removePostChanges,
  removeProjectChanges,
  runStage,
  type Change,
  type GitHubUser,
  type RunInfo,
  type RunStage,
  type Site,
  type SiteActivity,
  type SiteSummary,
  type SiteState,
  type Post,
  type Profile,
  type Project,
  type Note,
  type ThemeInfo,
  type ThemeCapabilityInfo,
  type CommitConflictInfo,
  type PublishResult,
  getThemeRegistry,
  getThemeCapabilityCatalog,
  listSites as listUserSites,
  applyPendingChanges,
  applyThemeWithResult,
  listRuns,
  rerunFailedJobs,
  loadSiteState,
  manifestNotesDir,
  noteChange,
  notesEnabled,
  removeNoteChange,
  sortNotes,
  uploadImage as uploadImageToRepo,
  updateOptions as updateOptionsInRepo,
  listPublishes,
  planRollback as planRollbackInRepo,
  rollbackTo,
  sanitizePendingChanges,
  inspectCommitConflict,
  isCommitConflict,
  getBranchHead,
  type PublishEntry,
  type RollbackPlan,
  type RunJob as RunJobInfo,
  type UploadContext,
} from "@colophon/core";
import { DEFAULT_THEME, ISSUE_REPO, SKELETON, SUGGESTED_REPO, THEMES, userSiteRepo } from "./config";

export type IssueResult =
  | { ok: true; url: string; existed: boolean }
  | { ok: false; message: string };
import { setAnalyticsKey } from "./analytics";
import { submitFeedbackIssue, type IssueRequest } from "./feedback-submit";
import { fetchStarred, putStar, type StarRequest } from "./star";
import { clearAllCache, clearCache, readCache, writeCache } from "./cache";
import {
  adoptBaseAfterOwnCommit,
  choosePendingBase,
  nextPendingBaseAfterPublish,
  remainingPendingAfterPublish,
  remainingPendingAfterRemote,
} from "./concurrency-rules";
import { clearAllActivityCaches } from "./activity";
import { errorCode, isPermanentSiteError, isUnauthorizedError } from "./boot-policy";
import { pendingNoteSlugs } from "./notes-view";
import { pollPublishRun } from "./publish-poll";
import { t } from "./i18n";
import { useOnlineStatus } from "./useOnlineStatus";
import { isBrowserOnline, type OfflineAction } from "./pwa-policy";
import {
  clearAllPending,
  clearPending,
  pendingBaseKey,
  pendingKey,
  readPending,
  readPendingBase,
  choosePendingSnapshot,
  pendingSourceFollowsMemory,
  selectPendingBaseForDraft,
  writePending,
  writePendingBase,
} from "./pending";
import {
  desktopCancelDeviceLogin,
  desktopOpenExternalUrl,
  desktopPollDeviceLogin,
  desktopStartDeviceLogin,
  isDesktopApp,
  type DesktopDeviceCode,
} from "./desktop";
import { clearToken, getToken, handleCallback, restoreDesktopToken, setToken, startLogin } from "./session";
import { trackSiteCreated } from "./visits";
import {
  HEARTBEAT_MS,
  REMOTE_CHECK_THROTTLE_MS,
  activeLease,
  claimLease,
  leaseKey,
  openSyncChannel,
  parseSiteKey,
  postSyncMessage,
  readLease,
  releaseLease,
  renewLease,
  sameSite,
  type SiteRef,
  type TabMessage,
} from "./tabSync";
import { useBeforeUnload } from "./useUnsavedGuard";
import {
  classifyRecoveryError,
  findPreviousUsableVersion,
  isFailedRun,
  isStaleRun,
  previousThemeForFailure,
  recoveryErrorKey,
  successfulRunShas,
  themeIdFromCommitMessage,
  unsuccessfulRunShas,
  type RecoveryCandidateState,
  type ThemeSwitchRecord,
} from "./recovery";

export type Phase = "boot" | "login" | "setup" | "ready";

export interface SetupInfo {
  login: string;
  userSiteExists: boolean;
  userSiteIsColophon: boolean;
}

export type DesktopAuthState = DesktopDeviceCode;

export interface PublishProgress {
  stage: RunStage;
  run: RunInfo | null;
}

export type ConflictOperation = "publish" | "options" | "theme";
export type ConflictChoice = "mine" | "remote" | "later";
export type UpdateOutcome = "saved" | "remote" | "later" | "failed";

export interface ConflictState {
  operation: ConflictOperation;
  info: CommitConflictInfo;
}

export interface RemoteUpdateState {
  remoteSha: string;
  baseSha?: string;
}

export type TabLockState =
  | { status: "active" }
  | { status: "claiming" }
  | { status: "blocked"; ownerTabId: string };

export interface PeerPublishState {
  active: boolean;
  stage?: RunStage | null;
}

export interface AppApi {
  phase: Phase;
  online: boolean;
  /** 离线重开时没有 token（sessionStorage 随窗口关闭清空）；可看缓存与草稿，联网后需重新登录才能做远端操作。 */
  needsLogin: boolean;
  /** 当前是否可执行真实 GitHub 动作（在线且已登录）；只读离线身份下为 false。 */
  remoteReady: boolean;
  /** remoteReady 为 false 时的用户提示（离线 / 需重新登录）；可用时为 null。 */
  remoteBlockedReason: string | null;
  user: GitHubUser | null;
  site: Site | null;
  state: SiteState | null;
  setup: SetupInfo | null;
  themes: ThemeInfo[];
  themeCapabilities: ThemeCapabilityInfo[];
  ensureThemes: () => Promise<void>;
  themesLoading: boolean;
  themesError: boolean;
  pending: Change[];
  busy: string;
  error: string | null;
  notice: string | null;
  dismissNotice: () => void;
  progress: PublishProgress | null;
  tabLock: TabLockState;
  peerPublish: PeerPublishState | null;
  takeOverEditing: () => Promise<void>;
  remoteUpdate: RemoteUpdateState | null;
  refreshFromRemote: () => Promise<void>;
  conflict: ConflictState | null;
  resolveConflict: (choice: ConflictChoice) => void;
  refresh: () => Promise<void>;
  desktopAuth: DesktopAuthState | null;
  cancelDesktopLogin: () => void;
  openDesktopAuthPage: () => void;
  login: () => void;
  logout: () => void;
  create: (repoName: string, themeId: string) => Promise<boolean>;
  connect: (repoName: string) => Promise<void>;
  checkRepo: (repoName: string) => Promise<boolean>;
  listSites: () => Promise<SiteSummary[]>;
  openSite: (owner: string, repo: string) => Promise<boolean>;
  startSetup: () => Promise<void>;
  cancelSetup: () => void;
  beginFormSession: () => () => void;
  saveProfile: (profile: Profile) => boolean;
  savePost: (post: Post, originalSlug?: string | null) => boolean;
  deletePost: (slug: string) => boolean;
  saveProject: (project: Project, originalSlug?: string | null) => boolean;
  deleteProject: (slug: string) => boolean;
  saveNote: (note: Note) => boolean;
  deleteNote: (slug: string) => boolean;
  discardNoteDraft: (slug: string) => boolean;
  switchTheme: (themeId: string) => Promise<boolean>;
  uploadImage: (file: File, context?: UploadContext) => Promise<string | null>;
  updateOptions: (options: Record<string, unknown>) => Promise<UpdateOutcome>;
  publishNow: () => Promise<void>;
  clearError: () => void;
  /** 某次构建的 job 与 step（失败时用来定位哪一步炸了） */
  runJobs: (runId: number) => Promise<RunJobInfo[] | null>;
  /** 仅刷新单次构建的状态并更新 lastRun，不清空待发布草稿 */
  refreshRun: (runId: number) => Promise<RunInfo | null>;
  /** 重新运行失败构建（POST rerun-failed-jobs），成功后刷新状态并继续 3 秒轮询；不清空草稿 */
  retryBuild: (runId: number) => Promise<{ ok: boolean; run?: RunInfo; error?: string }>;
  /** 当前正在后台轮询的重试 run id（用于禁用重复点击） */
  retryingRunId: number | null;
  /** 最近一次主题切换记录（用于失败后回到上一主题） */
  themeSwitch: ThemeSwitchRecord | null;
  /** 当前失败构建的上一可用版本选择结果（只读，不自动回退） */
  recovery: RecoveryCandidateState | null;
  history: PublishEntry[];
  historyLoading: boolean;
  historyError: string | null;
  loadHistory: () => Promise<void>;
  dismissProgress: () => void;
  loadActivity: () => Promise<SiteActivity>;
  rollbackPlan: (sha: string) => Promise<{ plan?: RollbackPlan; error?: string }>;
  rollback: (
    sha: string,
    expectedBaseSha?: string,
  ) => Promise<{
    ok: boolean;
    previousSha?: string;
    commitSha?: string;
    stage?: RunStage;
    warning?: string;
    error?: string;
  }>;
  /** 失败自救的恢复确认弹窗（由 Layout 挂载，不随失败面板/进度条切换而卸载） */
  rollbackPrompt: RollbackPrompt | null;
  openRollbackPrompt: (entry: PublishEntry, plan: RollbackPlan) => void;
  closeRollbackPrompt: () => void;
  /** 用学生自己的 token 在我们的公开仓库开一条 issue；同标题已存在就返回那条 */
  createIssue: (title: string, body: string, key: string) => Promise<IssueResult>;
  submitFeedback: (title: string, body: string) => Promise<IssueResult>;
  checkStarred: () => Promise<boolean | null>;
  starRepository: () => Promise<{ ok: boolean }>;
}

export interface RollbackPrompt {
  entry: PublishEntry;
  plan: RollbackPlan;
}

const SITE_KEY = "colophon.site";
const THEME_SWITCH_KEY = "colophon.lastThemeSwitch.v1";

function localGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function localSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 存储被禁用时仍保留当前会话的内存状态
  }
}

function localRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

function rememberSite(site: Site): void {
  localSet(SITE_KEY, `${site.owner}/${site.repo}`);
}

function rememberedSite(): { owner: string; repo: string } | null {
  const raw = localGet(SITE_KEY);
  if (!raw) return null;
  const [owner, repo] = raw.split("/");
  return owner && repo ? { owner, repo } : null;
}

/** 只持久化换主题记录里的标识与提交 sha，run 由最新 state.lastRun 重建；不保存 token 或内容。 */
function saveThemeSwitchRecord(record: ThemeSwitchRecord | null): void {
  if (!record) {
    localRemove(THEME_SWITCH_KEY);
    return;
  }
  const stored: ThemeSwitchRecord = { ...record, run: null };
  localSet(THEME_SWITCH_KEY, JSON.stringify(stored));
}

function readThemeSwitchRecord(siteKey: string): ThemeSwitchRecord | null {
  const raw = localGet(THEME_SWITCH_KEY);
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<ThemeSwitchRecord> | null;
    if (!data || typeof data !== "object") return null;
    if (data.siteKey !== siteKey) return null;
    if (typeof data.themeId !== "string" || !data.themeId.trim()) return null;
    if (typeof data.commitSha !== "string" || !data.commitSha.trim()) return null;
    if (data.previousThemeId != null && typeof data.previousThemeId !== "string") return null;
    return {
      siteKey,
      previousThemeId: data.previousThemeId ?? null,
      previousThemeName: typeof data.previousThemeName === "string" ? data.previousThemeName : null,
      themeId: data.themeId,
      themeName: typeof data.themeName === "string" ? data.themeName : null,
      commitSha: data.commitSha,
      run: null,
    };
  } catch {
    return null;
  }
}

export function useApp(): AppApi {
  const online = useOnlineStatus();
  const onlineRef = useRef(online);
  onlineRef.current = online;
  const remoteReason = useCallback((): "offline" | "login" | null => {
    if (!onlineRef.current) return "offline";
    if (!getToken() || !ghRef.current) return "login";
    return null;
  }, []);
  const requireOnline = useCallback((_action: OfflineAction): boolean => {
    const reason = remoteReason();
    if (reason) {
      setError(t(reason === "offline" ? "offline.blocked" : "login.required"));
      return false;
    }
    return true;
  }, [remoteReason]);
  const remoteBlockedMessage = useCallback((): string => {
    return t(remoteReason() === "offline" ? "offline.blocked" : "login.required");
  }, [remoteReason]);
  const [phase, setPhase] = useState<Phase>("boot");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [user, setUser] = useState<GitHubUser | null>(null);
  const [site, setSite] = useState<Site | null>(null);
  const [state, setState] = useState<SiteState | null>(null);
  const [setup, setSetup] = useState<SetupInfo | null>(null);
  const [themes, setThemes] = useState<ThemeInfo[]>([]);
  const [themeCapabilities, setThemeCapabilities] = useState<ThemeCapabilityInfo[]>([]);
  const [themeCapabilitiesLoaded, setThemeCapabilitiesLoaded] = useState(false);
  const [themesLoading, setThemesLoading] = useState(false);
  const [themesError, setThemesError] = useState(false);
  const [pending, setPending] = useState<Change[]>([]);
  const [busy, setBusyRaw] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [progress, setProgress] = useState<PublishProgress | null>(null);
  const [tabLock, setTabLock] = useState<TabLockState>({ status: "claiming" });
  const [leaseAttempt, setLeaseAttempt] = useState(0);
  const [peerPublish, setPeerPublish] = useState<PeerPublishState | null>(null);
  const [remoteUpdate, setRemoteUpdate] = useState<RemoteUpdateState | null>(null);
  const [conflict, setConflict] = useState<ConflictState | null>(null);
  const [themeSwitch, setThemeSwitch] = useState<ThemeSwitchRecord | null>(null);
  const [recovery, setRecovery] = useState<RecoveryCandidateState | null>(null);
  const [rollbackPrompt, setRollbackPrompt] = useState<RollbackPrompt | null>(null);
  const [desktopAuth, setDesktopAuth] = useState<DesktopAuthState | null>(null);
  const [retryWatch, setRetryWatch] = useState<{
    siteKey: string;
    runId: number;
    previousUpdatedAt: string | null;
  } | null>(null);

  const ghRef = useRef<GitHub | null>(null);
  const siteRef = useRef<Site | null>(null);
  const pendingRef = useRef<Change[]>([]);
  const stateRef = useRef<SiteState | null>(state);
  const freshStateRef = useRef<SiteState | null>(null);
  const pendingBaseRef = useRef<string | null>(null);
  const formBaseRef = useRef<string | null>(null);
  const formSessionRef = useRef<object | null>(null);
  const phaseRef = useRef<Phase>(phase);
  const progressRef = useRef<PublishProgress | null>(progress);
  const themeSwitchRef = useRef<ThemeSwitchRecord | null>(themeSwitch);
  const recoveryReqRef = useRef(0);
  const retryBusyRef = useRef(false);
  const tabLockRef = useRef<TabLockState>(tabLock);
  const remoteUpdateRef = useRef<RemoteUpdateState | null>(remoteUpdate);
  const conflictRef = useRef<ConflictState | null>(conflict);
  const conflictResolverRef = useRef<((choice: ConflictChoice) => void) | null>(null);
  const tabIdRef = useRef<string>("");
  if (!tabIdRef.current) {
    tabIdRef.current =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `tab-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
  const tabId = tabIdRef.current;
  const channelRef = useRef<BroadcastChannel | null>(null);
  const leaseRef = useRef<{ owner: string; repo: string; epoch: number } | null>(null);
  const publishStateRef = useRef<{ active: boolean; stage?: RunStage | null }>({ active: false });
  const remoteCheckAtRef = useRef(0);
  const siteSyncUntilRef = useRef(0);
  const syncSiteInProgressRef = useRef(false);
  const pageHiddenRef = useRef(false);
  const loadSeqRef = useRef(0);
  const desktopLoginRunRef = useRef(0);
  const busyRef = useRef("");
  const peerPublishRef = useRef<PeerPublishState | null>(null);
  peerPublishRef.current = peerPublish;
  const setBusy = useCallback((value: string) => {
    busyRef.current = value;
    setBusyRaw(value);
  }, []);
  siteRef.current = site;
  pendingRef.current = pending;
  stateRef.current = state;
  phaseRef.current = phase;
  progressRef.current = progress;
  themeSwitchRef.current = themeSwitch;
  tabLockRef.current = tabLock;
  remoteUpdateRef.current = remoteUpdate;
  conflictRef.current = conflict;

  useBeforeUnload(pending.length > 0);

  const setLock = useCallback((next: TabLockState) => {
    tabLockRef.current = next;
    setTabLock(next);
  }, []);

  const broadcast = useCallback((message: TabMessage) => {
    postSyncMessage(channelRef.current, message);
  }, []);

  const ownsActiveLease = useCallback((target?: SiteRef | null): boolean => {
    const active = siteRef.current;
    const held = leaseRef.current;
    if (!active || !held || tabLockRef.current.status !== "active") return false;
    if (target && !sameSite(active, target)) return false;
    if (!sameSite(held, active)) return false;
    const current = readLease(active.owner, active.repo);
    return (
      !!current &&
      current.tabId === tabIdRef.current &&
      current.epoch === held.epoch &&
      current.expiresAt > Date.now()
    );
  }, []);

  const releaseOwnedLease = useCallback(() => {
    const held = leaseRef.current;
    if (!held) return;
    releaseLease(held.owner, held.repo, tabIdRef.current, held.epoch);
    leaseRef.current = null;
    broadcast({
      type: "lease",
      tabId: tabIdRef.current,
      site: { owner: held.owner, repo: held.repo },
      action: "release",
      lease: null,
    });
  }, [broadcast]);

  const beginFormSession = useCallback(() => {
    const session = {};
    formSessionRef.current = session;
    formBaseRef.current = stateRef.current?.headSha ?? null;
    return () => {
      if (formSessionRef.current === session) {
        formSessionRef.current = null;
        formBaseRef.current = null;
      }
    };
  }, []);

  const cancelPendingConflict = useCallback(() => {
    const resolver = conflictResolverRef.current;
    conflictResolverRef.current = null;
    conflictRef.current = null;
    setConflict(null);
    resolver?.("later");
  }, []);

  const gh = useCallback((): GitHub => {
    if (!ghRef.current) throw new Error("not signed in");
    return ghRef.current;
  }, []);

  const fail = useCallback((e: unknown) => {
    console.error("[colophon]", e);
    if (e instanceof CoreError) setError(e.message);
    else if (e instanceof Error) setError(e.message);
    else setError(String(e));
  }, []);

  const restorePending = useCallback((target: Site, fresh: SiteState, fromStorage = false) => {
    const storedChanges = readPending(target.owner, target.repo);
    const storedBase = readPendingBase(target.owner, target.repo);
    const fromMemory = pendingSourceFollowsMemory(phaseRef.current === "ready", ownsActiveLease(target), fromStorage);
    const selected = choosePendingSnapshot({
      fromMemory,
      memory: { changes: pendingRef.current, baseSha: pendingBaseRef.current },
      storage: { changes: storedChanges, baseSha: storedBase },
    });
    const clean = sanitizePendingChanges(target.manifest, selected.changes);
    // 只有当前标签页持有该站点租约（或仍在启动阶段）时才允许改写共享草稿存储；
    // 被接管/跟随切站的标签页只读 storage，绝不能用旧内存里的 pending 复活到新站点。
    const canWrite = phaseRef.current !== "ready" || ownsActiveLease(target);
    if (canWrite && JSON.stringify(clean) !== JSON.stringify(storedChanges)) {
      writePending(target.owner, target.repo, clean);
    }
    if (clean.length === 0) {
      pendingBaseRef.current = null;
      if (canWrite) writePendingBase(target.owner, target.repo, null);
    } else {
      const base = selected.baseSha ?? storedBase ?? fresh.headSha ?? null;
      if (canWrite && base && storedBase !== base) writePendingBase(target.owner, target.repo, base);
      pendingBaseRef.current = base;
    }
    return { pending: clean, state: applyPendingChanges(fresh, clean) };
  }, [ownsActiveLease]);

  const loadState = useCallback(
    async (
      target: Site,
      opts?: { clearPending?: boolean; useStorageOnly?: boolean; preloaded?: SiteState },
    ) => {
      if (opts?.useStorageOnly) {
        // 放弃任何仍在飞行中的旧网络加载，避免它在接管恢复之后回写旧状态。
        loadSeqRef.current += 1;
        // 接管标签页时优先使用最后一次已知的远端快照，不因网络失败把他人草稿应用到旧状态上。
        if (siteRef.current && !sameSite(siteRef.current, target)) {
          return freshStateRef.current ?? stateRef.current!;
        }
        const fresh = freshStateRef.current ?? stateRef.current;
        if (!fresh) return stateRef.current!;
        // 接管时必须重新读取共享 storage，以被接管标签页最后的草稿为准。
        const restored = restorePending(target, fresh, true);
        pendingRef.current = restored.pending;
        stateRef.current = restored.state;
        setPending(restored.pending);
        setState(restored.state);
        remoteUpdateRef.current = null;
        setRemoteUpdate(null);
        return restored.state;
      }
      let next: SiteState;
      if (opts?.preloaded) {
        loadSeqRef.current += 1;
        next = opts.preloaded;
      } else {
        const seq = ++loadSeqRef.current;
        next = await getSite(gh(), target);
        // 加载期间站点可能已经再次切换或发起了更新的一次加载：丢弃过期响应。
        if (seq !== loadSeqRef.current) return next;
        if (siteRef.current && !sameSite(siteRef.current, target)) return next;
      }
      freshStateRef.current = next;
      writeCache(target, next);
      if (opts?.clearPending) {
        // 换主题/回退后的清草稿也必须在租约仍归自己时执行，否则会清掉接管标签页的新草稿。
        if (phaseRef.current === "ready" && !ownsActiveLease(target)) return next;
        clearPending(target.owner, target.repo);
        pendingBaseRef.current = null;
        pendingRef.current = [];
        setPending([]);
        stateRef.current = next;
        setState(next);
        broadcast({
          type: "pending",
          tabId: tabIdRef.current,
          site: { owner: target.owner, repo: target.repo },
          changes: [],
          baseSha: null,
        });
        remoteUpdateRef.current = null;
        setRemoteUpdate(null);
        return next;
      }
      const restored = restorePending(target, next);
      pendingRef.current = restored.pending;
      stateRef.current = restored.state;
      setPending(restored.pending);
      setState(restored.state);
      remoteUpdateRef.current = null;
      setRemoteUpdate(null);
      return restored.state;
    },
    [gh, restorePending, broadcast, ownsActiveLease],
  );

  /** 先完整取回目标站点内容，再原子切换 site + state；失败时保留旧站点，避免把 A 站内容带进 B 站草稿。 */
  const openConnected = useCallback(
    async (connected: Site, opts?: { clearPending?: boolean; remember?: boolean }) => {
      const next = await getSite(gh(), connected);
      loadSeqRef.current += 1;
      siteRef.current = connected;
      if (opts?.remember !== false) rememberSite(connected);
      setSite(connected);
      await loadState(connected, { preloaded: next, ...(opts?.clearPending ? { clearPending: true } : {}) });
      return next;
    },
    [gh, loadState],
  );

  const locate = useCallback(async (client: GitHub, login: string) => {
    // 先回到上次用的站点：项目站的地址不是 <login>.github.io，只靠探测根仓库会找不到
    const remembered = rememberedSite();
    let rememberedArchived = false;
    if (remembered && remembered.owner.toLowerCase() === login.toLowerCase()) {
      try {
        const connected = await connectSite(client, remembered.owner, remembered.repo);
        await openConnected(connected, { remember: false });
        setPhase("ready");
        return;
      } catch (error) {
        if (isPermanentSiteError(error)) {
          localRemove(SITE_KEY);
          rememberedArchived = errorCode(error) === "repo_archived";
        } else throw error;
      }
    }

    // 上次使用的站点已归档：自动切到账号下另一个未归档 Colophon 站点，不把用户丢回建站页。
    if (rememberedArchived) {
      try {
        const available = await listUserSites(client);
        if (available.length > 0) {
          const connected = await connectSite(client, available[0]!.owner, available[0]!.repo);
          await openConnected(connected);
          setPhase("ready");
          return;
        }
      } catch (error) {
        console.warn("[colophon] could not recover from archived remembered site", error);
      }
    }

    const rootRepo = userSiteRepo(login);
    const exists = await getRepo(client, login, rootRepo);

    if (exists) {
      try {
        const connected = await connectSite(client, login, rootRepo);
        await openConnected(connected);
        setPhase("ready");
        return;
      } catch (e) {
        if (e instanceof CoreError && e.code === "not_colophon_site") {
          setSetup({ login, userSiteExists: true, userSiteIsColophon: false });
          setPhase("setup");
          return;
        }
        // 根仓库已归档或 .site.json 无效：不能死磕它，继续探测默认项目站并允许进入建站 / 连接已有站点。
        if (!(e instanceof CoreError) || !["repo_archived", "invalid_manifest"].includes(e.code)) throw e;
      }
    }

    // 根地址不是 Colophon 站时，再看看默认的项目站名字；只吞掉“确实没有”，网络/限流错误要继续抛出。
    try {
      const suggested = await connectSite(client, login, SUGGESTED_REPO);
      await openConnected(suggested);
      setPhase("ready");
      return;
    } catch (e) {
      if (
        !(e instanceof CoreError) ||
        !["not_found", "not_colophon_site", "repo_archived", "invalid_manifest"].includes(e.code)
      ) {
        throw e;
      }
    }

    // 根仓库在 GitHub 上真实存在（仅因归档 / manifest 异常未能连接）时仍视为已占用，不能允许创建根地址。
    setSetup({ login, userSiteExists: exists !== null, userSiteIsColophon: false });
    setPhase("setup");
  }, [loadState, openConnected]);

  const boot = useCallback(async (freshOverride = false) => {
    setBusy("boot");
    let hasCached = false;
    try {
      const token = await handleCallback();
      const restored = token ? null : await restoreDesktopToken();
      const freshLogin = token !== null || freshOverride;
      const current = token ?? restored ?? getToken();
      if (!current) {
        const offlineNow = typeof navigator !== "undefined" && !isBrowserOnline(navigator.onLine);
        const rememberedNoToken = rememberedSite();
        const cachedNoToken = offlineNow && rememberedNoToken ? readCache(rememberedNoToken.owner, rememberedNoToken.repo) : null;
        if (rememberedNoToken && cachedNoToken) {
          try {
            freshStateRef.current = cachedNoToken.state;
            const restored = restorePending(cachedNoToken.site, cachedNoToken.state);
            pendingRef.current = restored.pending;
            stateRef.current = restored.state;
            setSite(cachedNoToken.site);
            setPending(restored.pending);
            setState(restored.state);
            setUser({ login: cachedNoToken.site.owner, name: null, avatar_url: "" });
            setNeedsLogin(true);
            setPhase("ready");
            return;
          } catch {
            // 缓存结构异常则退回登录页，不能把离线工作台卡死在 boot。
          }
        }
        setPhase("login");
        return;
      }
      setNeedsLogin(false);
      const client = new GitHub({ token: current });
      ghRef.current = client;

      // 先用上一次的快照渲染，网络请求在后台跑；刚完成新登录时跳过本地缓存，先验明登录身份防公用电脑串号
      const remembered = rememberedSite();
      let cached = !freshLogin && remembered ? readCache(remembered.owner, remembered.repo) : null;
      if (cached && remembered) {
        try {
          freshStateRef.current = cached.state;
          const restored = restorePending(cached.site, cached.state);
          pendingRef.current = restored.pending;
          stateRef.current = restored.state;
          setSite(cached.site);
          setPending(restored.pending);
          setState(restored.state);
          const cachedOwner = cached.site.owner;
          setUser((prev) => prev ?? { login: cachedOwner, name: null, avatar_url: "" });
          setPhase("ready");
          hasCached = true;
        } catch {
          // 损坏 / 过期结构的缓存不能把启动卡在 boot：清掉本地快照与暂存，继续走网络启动。
          clearCache(remembered.owner, remembered.repo);
          clearPending(remembered.owner, remembered.repo);
          localRemove(SITE_KEY);
          freshStateRef.current = null;
          pendingRef.current = [];
          stateRef.current = null;
          setSite(null);
          setPending([]);
          setState(null);
          cached = null;
        }
      }

      // 离线启动：直接用本地快照与草稿进入工作台，不发网络请求，也不显示网络错误横幅。
      if (hasCached && !(typeof navigator !== "undefined" && isBrowserOnline(navigator.onLine))) return;

      // 记得上次的站点时，一次 GraphQL 就能拿到用户、站点和全部内容；必须核对登录人与仓库归属一致
      if (remembered) {
        try {
          const loaded = await loadSiteState(client, remembered.owner, remembered.repo);
          if (loaded) {
            if (loaded.user.login.toLowerCase() !== loaded.site.owner.toLowerCase()) {
              localRemove(SITE_KEY);
              clearAllPending();
              clearAllCache();
              pendingBaseRef.current = null;
              setSite(null);
              setState(null);
              setPending([]);
              setUser(loaded.user);
              await locate(client, loaded.user.login);
              return;
            }
            freshStateRef.current = loaded.state;
            const restored = restorePending(loaded.site, loaded.state);
            pendingRef.current = restored.pending;
            stateRef.current = restored.state;
            setUser(loaded.user);
            setSite(loaded.site);
            writeCache(loaded.site, loaded.state);
            setPending(restored.pending);
            setState(restored.state);
            setPhase("ready");
            return;
          }
        } catch (error) {
          console.warn("[colophon] fast boot failed", error);
        }
      }

      const me = await client.user();
      setUser(me);

      const wrongOwner = remembered && remembered.owner.toLowerCase() !== me.login.toLowerCase();
      if (wrongOwner) {
        localRemove(SITE_KEY);
        clearAllPending();
        clearAllCache();
        pendingBaseRef.current = null;
        setSite(null);
        setState(null);
        setPending([]);
      }

      if (cached && !wrongOwner) {
        // 刷新失败就继续用缓存，不把用户踢回登录页
        await locate(client, me.login).catch((error) => console.warn("[colophon] refresh failed", error));
      } else {
        await locate(client, me.login);
      }
    } catch (e) {
      // 只有权限真的失效才登出；网络抖一下不应该把人踢回登录页或丢掉缓存的站点。
      const unauthorized = isUnauthorizedError(e);
      if (unauthorized) {
        clearToken();
        setPhase("login");
      } else if (hasCached || phaseRef.current === "ready") {
        // 已有缓存快照正在显示：保留它并展示错误，后台重试由用户刷新/重连完成
        if (!(typeof navigator !== "undefined" && isBrowserOnline(navigator.onLine))) return;
        fail(e);
        return;
      } else {
        setPhase("login");
      }
      fail(e);
    } finally {
      setBusy("");
    }
  }, [fail, locate, restorePending]);

  useEffect(() => {
    void boot();
  }, [boot]);

  const ensureThemes = useCallback(async () => {
    if ((themes.length > 0 && themeCapabilitiesLoaded) || !onlineRef.current || !ghRef.current) return;
    setThemesLoading(true);
    setThemesError(false);
    try {
      const [listResult, catalogResult] = await Promise.allSettled([
        themes.length > 0 ? Promise.resolve(themes) : getThemeRegistry(gh(), THEMES.owner, THEMES.repo),
        themeCapabilitiesLoaded ? Promise.resolve(themeCapabilities) : getThemeCapabilityCatalog(gh(), THEMES.owner, THEMES.repo),
      ]);
      if (listResult.status === "fulfilled") setThemes(listResult.value);
      if (catalogResult.status === "fulfilled") {
        setThemeCapabilities(catalogResult.value);
        setThemeCapabilitiesLoaded(true);
      }
      if (listResult.status === "rejected" || catalogResult.status === "rejected") setThemesError(true);
    } finally {
      setThemesLoading(false);
    }
    // 主题列表或能力目录加载失败不影响建站以外的功能；失败时页面显示错误与重试，下次进入 Theme / Setup 也会重试。
  }, [themes, themeCapabilities, themeCapabilitiesLoaded, gh]);

  const cancelDesktopLogin = useCallback(() => {
    desktopLoginRunRef.current += 1;
    setDesktopAuth(null);
    if (busyRef.current === "login") setBusy("");
    void desktopCancelDeviceLogin();
  }, [setBusy]);

  const openDesktopAuthPage = useCallback(() => {
    if (!desktopAuth?.verificationUri) return;
    void desktopOpenExternalUrl(desktopAuth.verificationUri).catch(() => undefined);
  }, [desktopAuth]);

  const login = useCallback(() => {
    if (!onlineRef.current) {
      setError(t("offline.blocked"));
      return;
    }
    if (!isDesktopApp()) {
      if (!startLogin()) setError(t("login.storageUnavailable"));
      return;
    }
    if (busyRef.current !== "") return;
    const runId = desktopLoginRunRef.current + 1;
    desktopLoginRunRef.current = runId;
    setError(null);
    setDesktopAuth(null);
    if (phaseRef.current !== "login") setPhase("login");
    setBusy("login");
    void (async () => {
      try {
        const code = await desktopStartDeviceLogin();
        if (desktopLoginRunRef.current !== runId) return;
        setDesktopAuth(code);
        void desktopOpenExternalUrl(code.verificationUri).catch(() => undefined);
        const result = await desktopPollDeviceLogin();
        if (desktopLoginRunRef.current !== runId) return;
        setDesktopAuth(null);
        setBusy("");
        if (!setToken(result.token, true)) {
          setError(t("login.storageUnavailable"));
          return;
        }
        if (!result.persisted) {
          setNotice(t("login.keychainUnavailable"));
        }
        await boot(true);
      } catch (e) {
        if (desktopLoginRunRef.current !== runId) return;
        setDesktopAuth(null);
        setBusy("");
        const message = e instanceof Error ? e.message : String(e ?? "");
        if (message === "cancelled") return;
        setError(message && message !== "desktop_unavailable" ? message : t("login.exchangeFailed"));
      }
    })();
  }, [boot, setBusy]);

  const logout = useCallback(() => {
    desktopLoginRunRef.current += 1;
    setDesktopAuth(null);
    if (busyRef.current === "login") setBusy("");
    void desktopCancelDeviceLogin();
    releaseOwnedLease();
    cancelPendingConflict();
    clearToken();
    localRemove(SITE_KEY);
    saveThemeSwitchRecord(null);
    clearAllPending();
    clearAllCache();
    clearAllActivityCaches();
    setAnalyticsKey("");
    pendingBaseRef.current = null;
    freshStateRef.current = null;
    ghRef.current = null;
    setUser(null);
    setSite(null);
    setState(null);
    setSetup(null);
    setPending([]);
    setRemoteUpdate(null);
    remoteUpdateRef.current = null;
    setPeerPublish(null);
    setNotice(null);
    setLock({ status: "claiming" });
    setPhase("login");
    broadcast({ type: "site", tabId, site: null });
  }, [releaseOwnedLease, cancelPendingConflict, setLock, broadcast, tabId]);

  const refresh = useCallback(async () => {
    if (!site || busyRef.current !== "") return;
    if (!requireOnline("refresh")) return;
    setBusy("refresh");
    try {
      await loadState(site);
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  }, [site, loadState, fail]);

  const create = useCallback(async (repoName: string, themeId: string): Promise<boolean> => {
    if (busyRef.current !== "") return false;
    if (!requireOnline("createSite")) return false;
    setBusy("create");
    setError(null);
    try {
      const created = await createSite(gh(), {
        skeleton: SKELETON,
        themes: THEMES,
        themeId: themeId || DEFAULT_THEME,
        repoName,
      });
      void trackSiteCreated("app", getToken());
      await openConnected(created, { clearPending: true });
      cancelPendingConflict();
      siteSyncUntilRef.current = 0;
      setSetup(null);
      setPhase("ready");
      resetHashRoute();
      broadcast({ type: "site", tabId, site: { owner: created.owner, repo: created.repo } });
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      setBusy("");
    }
  }, [gh, openConnected, fail, cancelPendingConflict, broadcast, tabId]);

  const connect = useCallback(async (repoName: string) => {
    if (!user || busyRef.current !== "") return;
    if (!requireOnline("switchSite")) return;
    setBusy("connect");
    setError(null);
    try {
      const connected = await connectSite(gh(), user.login, repoName);
      await openConnected(connected);
      cancelPendingConflict();
      siteSyncUntilRef.current = 0;
      setSetup(null);
      setPhase("ready");
      resetHashRoute();
      broadcast({ type: "site", tabId, site: { owner: connected.owner, repo: connected.repo } });
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  }, [gh, user, openConnected, fail, cancelPendingConflict, broadcast, tabId]);

  const checkRepo = useCallback(async (repoName: string) => {
    if (!user || !requireOnline("createSite")) return false;
    const repo = await getRepo(gh(), user.login, repoName);
    return repo !== null;
  }, [gh, user]);

  const listSites = useCallback(async (): Promise<SiteSummary[]> => {
    if (!requireOnline("switchSite")) return [];
    return listUserSites(gh());
  }, [gh, requireOnline]);

  const openSite = useCallback(
    async (owner: string, repo: string): Promise<boolean> => {
      const active = siteRef.current;
      if (
        active &&
        active.owner.toLowerCase() === owner.toLowerCase() &&
        active.repo.toLowerCase() === repo.toLowerCase()
      ) {
        return true;
      }
      if (busyRef.current !== "") return false;
      if (!requireOnline("switchSite")) return false;
      setBusy("switch");
      setError(null);
      try {
        const connected = await connectSite(gh(), owner, repo);
        // 只有目标站点内容也取回来了才切换当前站点；失败时旧站点和旧内容保持原样。
        await openConnected(connected);
        cancelPendingConflict();
        siteSyncUntilRef.current = 0;
        setSetup(null);
        setPhase("ready");
        broadcast({ type: "site", tabId, site: { owner: connected.owner, repo: connected.repo } });
        return true;
      } catch (e) {
        fail(e);
        return false;
      } finally {
        setBusy("");
      }
    },
    [gh, openConnected, fail, cancelPendingConflict, broadcast, tabId],
  );

  const startSetup = useCallback(async () => {
    if (!user || busyRef.current !== "") return;
    if (!requireOnline("createSite")) return;
    setBusy("setup");
    setError(null);
    try {
      const rootRepo = userSiteRepo(user.login);
      const root = await getRepo(gh(), user.login, rootRepo);
      const active = siteRef.current;
      const isCurrentColophonRoot =
        active !== null &&
        active.owner.toLowerCase() === user.login.toLowerCase() &&
        active.repo.toLowerCase() === rootRepo.toLowerCase();
      setSetup({
        login: user.login,
        userSiteExists: root !== null,
        userSiteIsColophon: root !== null && isCurrentColophonRoot,
      });
      setPhase("setup");
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  }, [gh, user, fail]);

  const cancelSetup = useCallback(() => {
    setError(null);
    setSetup(null);
    setPhase("ready");
  }, []);

  const askConflict = useCallback(
    (operation: ConflictOperation, info: CommitConflictInfo): Promise<ConflictChoice> => {
      const previous = conflictResolverRef.current;
      if (previous) previous("later");
      return new Promise<ConflictChoice>((resolve) => {
        conflictResolverRef.current = resolve;
        const next: ConflictState = { operation, info };
        conflictRef.current = next;
        setConflict(next);
      });
    },
    [],
  );

  const resolveConflict = useCallback((choice: ConflictChoice) => {
    const resolver = conflictResolverRef.current;
    conflictResolverRef.current = null;
    conflictRef.current = null;
    setConflict(null);
    resolver?.(choice);
  }, []);

  const localPathsOf = (error: unknown, fallback: string[]): string[] => {
    if (error instanceof CoreError && error.details && typeof error.details === "object") {
      const paths = (error.details as { localPaths?: unknown }).localPaths;
      if (Array.isArray(paths) && paths.every((path) => typeof path === "string")) {
        return paths as string[];
      }
    }
    return fallback;
  };

  const inspectConflict = useCallback(
    async (target: Site, expectedSha: string, localPaths: string[]) => {
      try {
        return await inspectCommitConflict(gh(), target, expectedSha, localPaths);
      } catch (e) {
        fail(e);
        return null;
      }
    },
    [gh, fail],
  );

  const clearPendingFor = useCallback(
    (target: SiteRef): boolean => {
      if (!ownsActiveLease(target)) return false;
      clearPending(target.owner, target.repo);
      pendingBaseRef.current = null;
      pendingRef.current = [];
      setPending([]);
      broadcast({
        type: "pending",
        tabId: tabIdRef.current,
        site: { owner: target.owner, repo: target.repo },
        changes: [],
        baseSha: null,
      });
      return true;
    },
    [broadcast, ownsActiveLease],
  );

  const announceProgress = useCallback(
    (next: PublishProgress | null, target?: Site | null) => {
      progressRef.current = next;
      setProgress(next);
      const s = target ?? siteRef.current;
      if (!s) return;
      const active = !!next && next.stage !== "done";
      publishStateRef.current = { active, ...(next ? { stage: next.stage } : {}) };
      // 失去租约的旧标签页不能再向其他标签页广播发布状态（接管者可能已开始自己的操作）。
      if (!ownsActiveLease(s)) return;
      broadcast({
        type: "publish",
        tabId: tabIdRef.current,
        site: { owner: s.owner, repo: s.repo },
        active,
        stage: next?.stage ?? null,
        run: next?.run ?? null,
      });
    },
    [broadcast, ownsActiveLease],
  );

  /** 把某个 run 的最新状态同步进 state.lastRun（只覆盖当前 HEAD 或同一个 run）。 */
  const adoptRunIntoState = useCallback((next: RunInfo) => {
    const current = stateRef.current;
    if (!current) return;
    const matchesHead = Boolean(next.sha && current.headSha && next.sha === current.headSha);
    const matchesLast = current.lastRun?.id === next.id;
    if (!matchesHead && !matchesLast) return;
    stateRef.current = { ...current, lastRun: next };
    setState((prev) => (prev ? { ...prev, lastRun: next } : prev));
  }, []);

  /** 后台轮询到的 run 状态同步回最近一次主题切换记录。 */
  const syncThemeSwitchRun = useCallback((next: RunInfo) => {
    const current = themeSwitchRef.current;
    if (!current) return;
    const matches = current.run?.id === next.id || Boolean(next.sha && next.sha === current.commitSha);
    if (!matches) return;
    const unchanged =
      current.run &&
      current.run.id === next.id &&
      current.run.status === next.status &&
      current.run.conclusion === next.conclusion &&
      current.run.updatedAt === next.updatedAt;
    if (unchanged) return;
    const updated = { ...current, run: next };
    themeSwitchRef.current = updated;
    setThemeSwitch(updated);
  }, []);

  useEffect(() => {
    // 刷新 / 重新打开后，从本地记录重建最近一次换主题，失败面板仍能给出“回到上一主题”。
    const restored = site ? readThemeSwitchRecord(`${site.owner}/${site.repo}`) : null;
    themeSwitchRef.current = restored;
    setThemeSwitch(restored);
    setRecovery(null);
    setRetryWatch(null);
    setRollbackPrompt(null);
    recoveryReqRef.current += 1;
  }, [site?.owner, site?.repo]);

  /** 自身提交（上传图片/保存设置）成功后，如父提交正是当前草稿/表单基准，则同步推进基准 */
  const adoptOwnCommit = useCallback(
    (target: Site, info: { previousSha: string; commitSha: string }) => {
      if (!ownsActiveLease(target)) return;
      if (formBaseRef.current && formBaseRef.current === info.previousSha) {
        formBaseRef.current = info.commitSha;
      }
      const storedBase = pendingBaseRef.current ?? readPendingBase(target.owner, target.repo);
      const nextBase = adoptBaseAfterOwnCommit(storedBase, info.previousSha, info.commitSha);
      if (nextBase && nextBase !== storedBase) {
        writePendingBase(target.owner, target.repo, nextBase);
        pendingBaseRef.current = nextBase;
        if (pendingRef.current.length > 0) {
          broadcast({
            type: "pending",
            tabId: tabIdRef.current,
            site: { owner: target.owner, repo: target.repo },
            changes: pendingRef.current,
            baseSha: nextBase,
          });
        }
      }
    },
    [ownsActiveLease, broadcast],
  );

  const stageMany = useCallback(
    (changes: Change[]): boolean => {
      if (changes.length === 0) return true;
      const active = siteRef.current;
      if (!active || !ownsActiveLease(active)) {
        setError(t("lock.blockedAction"));
        return false;
      }
      // pendingRef is the in-memory source of truth while we own the lease; storage may be stale after quota failure.
      const source = pendingRef.current;
      const paths = new Set(changes.map((change) => change.path));
      const next = [...source.filter((item) => !paths.has(item.path)), ...changes];
      const existingBase = pendingBaseRef.current ?? readPendingBase(active.owner, active.repo);
      const baseSha = choosePendingBase(
        existingBase,
        formBaseRef.current,
        stateRef.current?.headSha ?? freshStateRef.current?.headSha ?? null,
      );
      writePending(active.owner, active.repo, next);
      writePendingBase(active.owner, active.repo, baseSha);
      pendingBaseRef.current = baseSha;
      pendingRef.current = next;
      setPending(next);
      broadcast({
        type: "pending",
        tabId: tabIdRef.current,
        site: { owner: active.owner, repo: active.repo },
        changes: next,
        baseSha,
      });
      return true;
    },
    [ownsActiveLease, broadcast],
  );

  const stage = useCallback((change: Change): boolean => stageMany([change]), [stageMany]);

  const saveProfile = useCallback((profile: Profile): boolean => {
    if (!site) return false;
    const profileFile = String(site.manifest.content.profile ?? "src/data/profile.json").replace(/^\/+|\/+$/g, "");
    if (stateRef.current?.broken?.some((item) => item.path === profileFile)) {
      setError(t("editor.invalidProfile"));
      return false;
    }
    if (!stage(profileChange(site.manifest, profile))) return false;
    setState((prev) => (prev ? { ...prev, profile } : prev));
    return true;
  }, [site, stage]);

  const savePost = useCallback((post: Post, originalSlug?: string | null): boolean => {
    if (!site) return false;
    const oldSlug = originalSlug ?? null;
    const currentPosts = stateRef.current?.posts ?? [];
    const previous = oldSlug ? currentPosts.find((item) => item.slug === oldSlug) : undefined;
    // 不允许新建时撞上已有条目，也不允许改名覆盖另一篇文章。
    if (currentPosts.some((item) => item.slug === post.slug && item.slug !== oldSlug)) {
      setError(t("editor.slugTaken"));
      return false;
    }
    const renaming = Boolean(oldSlug && oldSlug !== post.slug);
    const changes = postChanges(site.manifest, post);
    if (renaming && oldSlug) {
      changes.push(...removePostChanges(site.manifest, previous ?? { slug: oldSlug }));
    } else {
      for (const locale of Object.keys(previous?.translations ?? {})) {
        if (!post.translations?.[locale]) {
          changes.push({ path: postTranslationPath(site.manifest, post.slug, locale), content: null });
        }
      }
    }
    if (!stageMany(changes)) return false;
    setState((prev) => {
      if (!prev) return prev;
      const posts = prev.posts.filter((item) => item.slug !== post.slug && item.slug !== oldSlug);
      return { ...prev, posts: [...posts, post].sort((a, b) => b.published.localeCompare(a.published)) };
    });
    return true;
  }, [site, stageMany]);

  const deletePost = useCallback((slug: string): boolean => {
    if (!site || !requireOnline("delete")) return false;
    const previous = stateRef.current?.posts.find((item) => item.slug === slug);
    if (!stageMany(removePostChanges(site.manifest, previous ?? { slug }))) return false;
    setState((prev) => (prev ? { ...prev, posts: prev.posts.filter((item) => item.slug !== slug) } : prev));
    return true;
  }, [site, stageMany]);

  const saveProject = useCallback((project: Project, originalSlug?: string | null): boolean => {
    if (!site) return false;
    const oldSlug = originalSlug ?? null;
    const currentProjects = stateRef.current?.projects ?? [];
    const previous = oldSlug ? currentProjects.find((item) => item.slug === oldSlug) : undefined;
    if (currentProjects.some((item) => item.slug === project.slug && item.slug !== oldSlug)) {
      setError(t("editor.slugTaken"));
      return false;
    }
    const renaming = Boolean(oldSlug && oldSlug !== project.slug);
    const changes = projectChanges(site.manifest, project);
    if (renaming && oldSlug) {
      changes.push(...removeProjectChanges(site.manifest, previous ?? { slug: oldSlug }));
    } else {
      for (const locale of Object.keys(previous?.translations ?? {})) {
        if (!project.translations?.[locale]) {
          changes.push({ path: projectTranslationPath(site.manifest, project.slug, locale), content: null });
        }
      }
    }
    if (!stageMany(changes)) return false;
    setState((prev) => {
      if (!prev) return prev;
      const projects = prev.projects.filter((item) => item.slug !== project.slug && item.slug !== oldSlug);
      return {
        ...prev,
        projects: [...projects, project].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
      };
    });
    return true;
  }, [site, stageMany]);

  const deleteProject = useCallback((slug: string): boolean => {
    if (!site || !requireOnline("delete")) return false;
    const previous = stateRef.current?.projects.find((item) => item.slug === slug);
    if (!stageMany(removeProjectChanges(site.manifest, previous ?? { slug }))) return false;
    setState((prev) => (prev ? { ...prev, projects: prev.projects.filter((item) => item.slug !== slug) } : prev));
    return true;
  }, [site, stageMany]);

  /** 放弃一条小笺的未发布草稿：删掉对应的 pending 改动，状态回到已发布内容 */
  const discardNoteDraft = useCallback((slug: string): boolean => {
    const active = siteRef.current;
    if (!active || !notesEnabled(active.manifest)) return false;
    const dir = manifestNotesDir(active.manifest);
    if (!dir) return false;
    if (!ownsActiveLease(active)) {
      setError(t("lock.blockedAction"));
      return false;
    }
    const targetPath = `${dir}/${slug}.md`;
    const source = pendingRef.current;
    const next = source.filter((change) => change.path !== targetPath);
    if (next.length === source.length) return false;
    if (next.length > 0) {
      const base = pendingBaseRef.current ?? readPendingBase(active.owner, active.repo);
      writePending(active.owner, active.repo, next);
      if (base) {
        writePendingBase(active.owner, active.repo, base);
        pendingBaseRef.current = base;
      }
    } else {
      writePending(active.owner, active.repo, []);
      writePendingBase(active.owner, active.repo, null);
      pendingBaseRef.current = null;
    }
    pendingRef.current = next;
    setPending(next);
    broadcast({
      type: "pending",
      tabId: tabIdRef.current,
      site: { owner: active.owner, repo: active.repo },
      changes: next,
      baseSha: pendingBaseRef.current,
    });
    const fresh = freshStateRef.current;
    if (fresh) {
      const nextState = applyPendingChanges(fresh, next);
      stateRef.current = nextState;
      setState(nextState);
    }
    return true;
  }, [broadcast, ownsActiveLease]);

  const saveNote = useCallback((note: Note): boolean => {
    if (!site || !notesEnabled(site.manifest)) return false;
    if (!stage(noteChange(site.manifest, note))) return false;
    setState((prev) =>
      prev
        ? { ...prev, notes: sortNotes([...prev.notes.filter((item) => item.slug !== note.slug), note]) }
        : prev,
    );
    return true;
  }, [site, stage]);

  const deleteNote = useCallback((slug: string): boolean => {
    if (!site || !notesEnabled(site.manifest) || !requireOnline("delete")) return false;
    const dir = manifestNotesDir(site.manifest);
    if (!dir) return false;
    const targetPath = `${dir}/${slug}.md`;
    const published = (freshStateRef.current ?? stateRef.current)?.notes.some((item) => item.slug === slug) ?? false;
    const pendingList = ownsActiveLease(site) ? pendingRef.current : readPending(site.owner, site.repo);
    if (!published && pendingList.some((change) => change.path === targetPath)) {
      // 只存在于草稿里的新小笺：删除 = 直接撤销草稿，不产生一个无意义的删除提交
      return discardNoteDraft(slug);
    }
    if (!stage(removeNoteChange(site.manifest, slug))) return false;
    setState((prev) => (prev ? { ...prev, notes: prev.notes.filter((item) => item.slug !== slug) } : prev));
    return true;
  }, [site, ownsActiveLease, stage, discardNoteDraft]);

  const applyPublishRemote = useCallback(
    async (target: Site, info: CommitConflictInfo) => {
      if (!ownsActiveLease(target)) return;
      // 持有租约时内存草稿是最新的（配额写失败后 storage 可能仍是旧快照）；绝不能用旧存储覆盖或丢掉内存草稿。
      const remaining = remainingPendingAfterRemote(pendingRef.current, info.conflictingPaths);
      if (remaining.length > 0) {
        writePending(target.owner, target.repo, remaining);
        writePendingBase(target.owner, target.repo, info.currentParentSha);
        pendingBaseRef.current = info.currentParentSha;
      } else {
        writePending(target.owner, target.repo, []);
        writePendingBase(target.owner, target.repo, null);
        pendingBaseRef.current = null;
      }
      pendingRef.current = remaining;
      setPending(remaining);
      broadcast({
        type: "pending",
        tabId: tabIdRef.current,
        site: { owner: target.owner, repo: target.repo },
        changes: remaining,
        baseSha: remaining.length > 0 ? info.currentParentSha : null,
      });
      try {
        const fresh = await getSite(gh(), target);
        if (!ownsActiveLease(target) || !sameSite(siteRef.current, target)) return;
        freshStateRef.current = fresh;
        writeCache(target, fresh);
        const clean = sanitizePendingChanges(target.manifest, remaining);
        const nextState = applyPendingChanges(fresh, clean);
        stateRef.current = nextState;
        setState(nextState);
        remoteUpdateRef.current = null;
        setRemoteUpdate(null);
      } catch (error) {
        console.warn("[colophon] reload after conflict failed", error);
        if (ownsActiveLease(target) && sameSite(siteRef.current, target)) fail(error);
        return;
      }
      if (!ownsActiveLease(target) || !sameSite(siteRef.current, target)) return;
      setNotice(t("conflict.remoteApplied", { n: info.conflictingPaths.length }));
    },
    [broadcast, gh, ownsActiveLease, fail],
  );

  const finishPublish = useCallback(
    async (
      target: Site,
      submitted: Change[],
      result: PublishResult,
      expectedUsed: string | null | undefined,
    ) => {
      const lostLease = () => !ownsActiveLease(target) || !sameSite(siteRef.current, target);
      if (lostLease()) {
        announceProgress(null, target);
        return;
      }
      const remaining = remainingPendingAfterPublish(pendingRef.current, submitted);
      const previousBase = selectPendingBaseForDraft(
        pendingBaseRef.current,
        readPendingBase(target.owner, target.repo),
        ownsActiveLease(target),
      );
      const nextBase = nextPendingBaseAfterPublish(
        remaining.length,
        previousBase,
        expectedUsed,
        result.commitSha,
      );
      writePending(target.owner, target.repo, remaining);
      writePendingBase(target.owner, target.repo, nextBase);
      pendingBaseRef.current = nextBase;
      pendingRef.current = remaining;
      setPending(remaining);
      broadcast({
        type: "pending",
        tabId: tabIdRef.current,
        site: { owner: target.owner, repo: target.repo },
        changes: remaining,
        baseSha: nextBase,
      });
      // 提交已经成功：先把本地 HEAD 推进到本次 commit，构建轮询期间的新草稿不会拿到旧基准
      if (freshStateRef.current) freshStateRef.current = { ...freshStateRef.current, headSha: result.commitSha };
      if (stateRef.current) stateRef.current = { ...stateRef.current, headSha: result.commitSha };
      setState((prev) => (prev ? { ...prev, headSha: result.commitSha } : prev));
      remoteUpdateRef.current = null;
      setRemoteUpdate(null);

      const poll = await pollPublishRun({
        sha: result.commitSha,
        getRunForCommit: (sha) => getRunForCommit(gh(), target.owner, target.repo, sha),
        getRun: (runId) => getRun(gh(), target.owner, target.repo, runId),
        getRunJobs: (runId) => getRunJobs(gh(), target.owner, target.repo, runId),
        stageOf: runStage,
        isCancelled: lostLease,
        onProgress: (progress) => {
          if (!lostLease()) announceProgress(progress, target);
        },
      });
      if (poll.cancelled || lostLease()) {
        announceProgress(null, target);
        return;
      }
      if (poll.warning) {
        // 提交已经成功：轮询超时/失败只给提示，不把成功提交报成“发布失败”，也不阻塞后续编辑。
        announceProgress(null, target);
        setNotice(t("publish.buildPending"));
      }
      try {
        await loadState(target);
      } catch (error) {
        console.warn("[colophon] reload after publish failed", error);
        if (!lostLease()) setNotice(t("publish.refreshFailed"));
      }
      if (lostLease()) {
        announceProgress(null, target);
        return;
      }
      if (poll.stage === "done") {
        setTimeout(() => {
          const cur = siteRef.current;
          if (
            cur &&
            cur.owner.toLowerCase() === target.owner.toLowerCase() &&
            cur.repo.toLowerCase() === target.repo.toLowerCase() &&
            progressRef.current?.stage === "done"
          ) {
            announceProgress(null, target);
          }
        }, 6000);
      }
    },
    [broadcast, gh, announceProgress, loadState, ownsActiveLease],
  );

  const switchTheme = useCallback(
    async (themeId: string): Promise<boolean> => {
      if (!site || busyRef.current !== "") return false;
      if (!requireOnline("switchTheme")) return false;
      const target = site;
      if (!ownsActiveLease(target)) return false;
      setBusy("theme");
      setRetryWatch(null);
      setError(null);
      setNotice(null);
      try {
        // 小笺草稿保护：任何换主题 / 更新主题文件都会清理待发布草稿；
        // 只要还有未发布的小笺改动就先拦截，要求用户先发布或在小笺页放弃。
        const pendingNoteDrafts = pendingNoteSlugs(pendingRef.current, manifestNotesDir(target.manifest));
        if (pendingNoteDrafts.size > 0) {
          setError(t("notes.switchBlocked", { n: pendingNoteDrafts.size }));
          return false;
        }
        const previousThemeId = target.manifest.id ?? null;
        const previousThemeName = target.manifest.name ?? null;
        let expected = stateRef.current?.headSha;
        let inspectedFresh = false;
        while (true) {
          if (!ownsActiveLease(target)) return false;
          try {
            const applied = await applyThemeWithResult(
              gh(),
              target,
              { themes: THEMES, themeId },
              expected ? { expectedParentSha: expected } : undefined,
            );
            // 上传/提交期间租约可能已被另一个标签页接管：不能再清草稿或覆盖对方状态。
            if (!ownsActiveLease(target)) return false;
            if (!clearPendingFor(target)) return false;
            const commitSha = applied.commit.commitSha;
            const record: ThemeSwitchRecord = {
              siteKey: `${target.owner}/${target.repo}`,
              previousThemeId,
              previousThemeName,
              themeId,
              themeName: applied.site.manifest.name ?? null,
              commitSha,
              run: null,
            };
            themeSwitchRef.current = record;
            setThemeSwitch(record);
            saveThemeSwitchRecord(record);
            if (progressRef.current?.stage === "failed") announceProgress(null, target);
            freshStateRef.current = null;
            setSite(applied.site);
            const loaded = await loadState(applied.site, { clearPending: true });
            const loadedRun =
              loaded?.lastRun && loaded.lastRun.sha === commitSha ? loaded.lastRun : null;
            if (loadedRun && ownsActiveLease(target) && themeSwitchRef.current?.commitSha === commitSha) {
              const updated = { ...record, run: loadedRun };
              themeSwitchRef.current = updated;
              setThemeSwitch(updated);
            }
            return true;
          } catch (e) {
            if (!isCommitConflict(e)) throw e;
            if (!expected || !ownsActiveLease(target)) throw e;
            const info = await inspectConflict(target, expected, localPathsOf(e, []));
            if (!ownsActiveLease(target)) return false;
            if (!info) {
              if (inspectedFresh) throw e;
              inspectedFresh = true;
              continue;
            }
            inspectedFresh = false;
            const choice = await askConflict("theme", info);
            if (!ownsActiveLease(target)) return false;
            if (choice === "later") {
              setNotice(t("conflict.laterNotice"));
              return false;
            }
            if (choice === "remote") {
              const connected = await connectSite(gh(), target.owner, target.repo);
              if (!ownsActiveLease(target)) return false;
              setSite(connected);
              await loadState(connected);
              if (!ownsActiveLease(target)) return false;
              setNotice(t("conflict.remoteTheme"));
              return false;
            }
            expected = info.currentParentSha;
          }
        }
      } catch (e) {
        fail(e);
        return false;
      } finally {
        setBusy("");
      }
    },
    [site, gh, loadState, fail, ownsActiveLease, inspectConflict, askConflict, clearPendingFor, announceProgress],
  );

  const uploadImage = useCallback(async (file: File, context?: UploadContext): Promise<string | null> => {
    if (!site || busyRef.current !== "") return null;
    if (!requireOnline("upload")) return null;
    if (!ownsActiveLease(site)) return null;
    if (file.size > 5 * 1024 * 1024) {
      fail(new CoreError("invalid_input", "图片太大了，控制在 5MB 以内。"));
      return null;
    }
    setBusy("upload");
    setError(null);
    try {
      const base64 = await fileToBase64(file);
      let committed: { previousSha: string; commitSha: string } | null = null;
      const path = await uploadImageToRepo(gh(), site, {
        name: file.name,
        base64,
        ...(context?.title ? { title: context.title } : {}),
        ...(context?.date ? { date: context.date } : {}),
        onCommitted: (info) => {
          committed = info;
        },
      });
      if (!ownsActiveLease(site)) return path;
      if (committed) adoptOwnCommit(site, committed);
      await loadState(site);
      return path;
    } catch (e) {
      fail(e);
      return null;
    } finally {
      setBusy("");
    }
  }, [site, gh, loadState, fail, ownsActiveLease, adoptOwnCommit, setBusy]);

  const updateOptions = useCallback(
    async (options: Record<string, unknown>): Promise<UpdateOutcome> => {
      if (!site || busyRef.current !== "") return "failed";
      if (!requireOnline("saveOptions")) return "failed";
      const target = site;
      if (!ownsActiveLease(target)) return "failed";
      setBusy("options");
      setError(null);
      setNotice(null);
      try {
        let expected = stateRef.current?.headSha;
        let inspectedFresh = false;
        while (true) {
          if (!ownsActiveLease(target)) return "failed";
          try {
            const committed = await updateOptionsInRepo(
              gh(),
              target,
              options,
              expected ? { expectedParentSha: expected } : undefined,
            );
            if (!ownsActiveLease(target)) return "failed";
            adoptOwnCommit(target, { previousSha: committed.previousSha, commitSha: committed.commitSha });
            await loadState(target);
            return "saved";
          } catch (e) {
            if (!isCommitConflict(e)) throw e;
            if (!expected || !ownsActiveLease(target)) throw e;
            const info = await inspectConflict(target, expected, localPathsOf(e, ["src/data/site.json"]));
            if (!ownsActiveLease(target)) return "failed";
            if (!info) {
              if (inspectedFresh) throw e;
              inspectedFresh = true;
              continue;
            }
            inspectedFresh = false;
            const choice = await askConflict("options", info);
            if (!ownsActiveLease(target)) return "failed";
            if (choice === "later") {
              setNotice(t("conflict.laterNotice"));
              return "later";
            }
            if (choice === "remote") {
              await loadState(target);
              if (!ownsActiveLease(target)) return "failed";
              setNotice(t("conflict.remoteOptions"));
              return "remote";
            }
            expected = info.currentParentSha;
          }
        }
      } catch (e) {
        fail(e);
        return "failed";
      } finally {
        setBusy("");
      }
    },
    [site, gh, loadState, fail, ownsActiveLease, inspectConflict, askConflict, adoptOwnCommit],
  );

  const dismissProgress = useCallback(() => {
    if (progressRef.current?.stage !== "failed") return;
    announceProgress(null);
  }, [announceProgress]);

  const publishNow = useCallback(async () => {
    if (!site || pending.length === 0 || busyRef.current !== "") return;
    if (!requireOnline("publish")) return;
    const target = site;
    if (!ownsActiveLease(target)) return;
    setBusy("publish");
    setError(null);
    setNotice(null);
    announceProgress({ stage: "queued", run: null }, target);
    try {
      const submitted = pendingRef.current.length > 0 ? pendingRef.current : pending;
      if (submitted.length === 0) {
        announceProgress(null, target);
        return;
      }
      const localPaths = submitted.map((item) => item.path);
      let expected =
        selectPendingBaseForDraft(pendingBaseRef.current, readPendingBase(target.owner, target.repo), ownsActiveLease(target)) ??
        stateRef.current?.headSha ??
        undefined;
      let inspectedFresh = false;
      while (true) {
        if (!ownsActiveLease(target)) {
          announceProgress(null, target);
          return;
        }
        if (!requireOnline("mergePublish")) {
          announceProgress(null, target);
          return;
        }
        try {
          const result = await publish(
            gh(),
            target,
            submitted,
            expected ? { expectedParentSha: expected } : undefined,
          );
          if (!result) {
            announceProgress(null, target);
            return;
          }
          if (!ownsActiveLease(target)) {
            // 提交已经成功写进仓库；即使期间被另一标签页接管，也要从共享 pending 移除已提交的相同改动，
            // 否则下一个发布者会把已提交内容当成草稿再冲突一次（不碰他人新改的路径 / 内容）。
            const stored = readPending(target.owner, target.repo);
            const remaining = remainingPendingAfterPublish(stored, submitted);
            if (JSON.stringify(remaining) !== JSON.stringify(stored)) {
              const previousBase = readPendingBase(target.owner, target.repo) ?? pendingBaseRef.current;
              const nextBase = nextPendingBaseAfterPublish(
                remaining.length,
                previousBase,
                expected ?? null,
                result.commitSha,
              );
              writePending(target.owner, target.repo, remaining);
              writePendingBase(target.owner, target.repo, nextBase);
              if (pendingRef.current.length !== stored.length || pendingRef.current.some((item, index) => item !== stored[index])) {
                pendingRef.current = remaining;
                pendingBaseRef.current = nextBase;
                if (sameSite(siteRef.current, target)) setPending(remaining);
              }
            }
            announceProgress(null, target);
            return;
          }
          if (expected && formBaseRef.current === expected) {
            formBaseRef.current = result.commitSha;
          }
          await finishPublish(target, submitted, result, expected ?? null);
          return;
        } catch (e) {
          if (!isCommitConflict(e)) throw e;
          if (!expected || !ownsActiveLease(target)) throw e;
          const info = await inspectConflict(target, expected, localPathsOf(e, localPaths));
          if (!ownsActiveLease(target)) {
            announceProgress(null, target);
            return;
          }
          if (!info) {
            if (inspectedFresh) throw e;
            inspectedFresh = true;
            continue;
          }
          inspectedFresh = false;
          announceProgress(null, target);
          const choice = await askConflict("publish", info);
          if (!ownsActiveLease(target)) return;
          if (choice === "later") {
            setNotice(t("conflict.laterNotice"));
            return;
          }
          if (choice === "remote") {
            await applyPublishRemote(target, info);
            return;
          }
          expected = info.currentParentSha;
          announceProgress({ stage: "queued", run: null }, target);
        }
      }
    } catch (e) {
      if (ownsActiveLease(target)) fail(e);
      announceProgress(null, target);
    } finally {
      if (!ownsActiveLease(target)) {
        progressRef.current = null;
        setProgress(null);
      }
      publishStateRef.current = { active: false };
      setBusy("");
    }
  }, [
    site,
    pending,
    gh,
    fail,
    ownsActiveLease,
    announceProgress,
    inspectConflict,
    askConflict,
    applyPublishRemote,
    finishPublish,
  ]);

  const loadActivity = useCallback(async (): Promise<SiteActivity> => {
    if (!site) throw new Error("no site");
    const reason = remoteReason();
    if (reason) throw new CoreError("network", t(reason === "offline" ? "offline.blocked" : "login.required"));
    return getSiteActivity(gh(), site);
  }, [site, gh, remoteReason]);

  const runJobs = useCallback(
    async (runId: number): Promise<RunJobInfo[] | null> => {
      if (!site || !onlineRef.current || !ghRef.current) return null;
      try {
        return await getRunJobs(gh(), site.owner, site.repo, runId);
      } catch {
        return null;
      }
    },
    [site, gh],
  );

  const refreshRun = useCallback(
    async (runId: number): Promise<RunInfo | null> => {
      if (!site || !onlineRef.current || !ghRef.current) return null;
      try {
        const next = await getRun(gh(), site.owner, site.repo, runId);
        adoptRunIntoState(next);
        syncThemeSwitchRun(next);
        const active = progressRef.current;
        if (active?.run?.id === runId) {
          // 重试已被接受但 GitHub 暂时仍返回旧的 failure：保留排队中，交给重试 watcher 判断。
          const staleOptimisticFailure =
            active.stage === "queued" &&
            next.status === "completed" &&
            next.conclusion === "failure" &&
            active.run?.updatedAt === next.updatedAt;
          if (staleOptimisticFailure) return next;
          let stage = active.stage;
          if (next.status === "completed") {
            stage =
              next.conclusion === "success"
                ? "done"
                : next.conclusion === "cancelled" || next.conclusion === "skipped"
                  ? "cancelled"
                  : "failed";
          } else if (active.stage === "failed") {
            stage = "queued";
          }
          if (stage !== active.stage || next.updatedAt !== active.run.updatedAt) {
            announceProgress({ stage, run: next }, siteRef.current ?? site);
          }
        }
        return next;
      } catch {
        return null;
      }
    },
    [site, gh, adoptRunIntoState, syncThemeSwitchRun, announceProgress],
  );

  const retryBuild = useCallback(
    async (runId: number): Promise<{ ok: boolean; run?: RunInfo; error?: string }> => {
      if (!site) return { ok: false, error: t("recovery.unavailable") };
      if (!requireOnline("publish")) return { ok: false, error: remoteBlockedMessage() };
      const target = site;
      if (!ownsActiveLease(target)) return { ok: false, error: t("lock.blockedAction") };
      if (retryBusyRef.current || busyRef.current !== "") {
        return { ok: false, error: t("recovery.busy") };
      }
      const knownRun =
        progressRef.current?.run?.id === runId
          ? progressRef.current.run
          : stateRef.current?.lastRun?.id === runId
            ? stateRef.current.lastRun
            : themeSwitchRef.current?.run?.id === runId
              ? themeSwitchRef.current.run
              : null;
      // 旧提交的失败构建不能重跑，否则可能把旧内容重新部署到 Pages。
      if (isStaleRun(knownRun, stateRef.current?.headSha)) {
        return { ok: false, error: t("recovery.staleHint") };
      }
      const previousUpdatedAt = knownRun?.updatedAt ?? null;
      retryBusyRef.current = true;
      setBusy("retry");
      setError(null);
      setNotice(null);
      try {
        try {
          await rerunFailedJobs(gh(), target.owner, target.repo, runId);
        } catch (error) {
          const kind = classifyRecoveryError(error);
          return { ok: false, error: t(recoveryErrorKey(kind)) };
        }
        if (!ownsActiveLease(target)) return { ok: false, error: t("lock.blockedAction") };
        // GitHub 偶尔会在 rerun 后短暂仍返回旧的 failure 结论；有限重试直到看到状态变化，
        // 之后交给后台 3 秒轮询继续刷新（不把草稿或页面状态押在这次刷新上）。
        let next: RunInfo | null = null;
        for (let attempt = 0; attempt < 4; attempt += 1) {
          if (attempt > 0) await sleep(attempt === 1 ? 400 : 1000);
          if (!ownsActiveLease(target)) break;
          try {
            next = await getRun(gh(), target.owner, target.repo, runId);
          } catch {
            next = null;
            break;
          }
          if (next && !(next.status === "completed" && next.conclusion === "failure" && next.updatedAt === previousUpdatedAt)) {
            break;
          }
        }
        if (!ownsActiveLease(target)) return { ok: false, error: t("lock.blockedAction") };
        const staleFailure = Boolean(
          next &&
            next.status === "completed" &&
            next.conclusion === "failure" &&
            next.updatedAt === previousUpdatedAt,
        );
        const active = next && !staleFailure ? next : null;
        if (active) {
          const jobs = await getRunJobs(gh(), target.owner, target.repo, runId).catch(() => []);
          if (!ownsActiveLease(target)) return { ok: false, error: t("lock.blockedAction") };
          const stage = runStage(active, jobs);
          adoptRunIntoState(active);
          syncThemeSwitchRun(active);
          announceProgress({ stage, run: active }, target);
          if (active.status === "completed") {
            if (active.conclusion === "success") {
              setTimeout(() => {
                if (progressRef.current?.run?.id === active.id && progressRef.current.stage === "done") {
                  announceProgress(null, siteRef.current ?? target);
                }
              }, 6000);
            }
            return { ok: true, run: active };
          }
        } else if (knownRun) {
          // 先在界面上切到排队中；真实状态由下面的后台轮询替换。
          const queued: RunInfo = { ...knownRun, status: "queued", conclusion: null };
          announceProgress({ stage: "queued", run: queued }, target);
        }
        setRetryWatch({ siteKey: `${target.owner}/${target.repo}`, runId, previousUpdatedAt });
        return { ok: true, ...(active ? { run: active } : {}) };
      } finally {
        retryBusyRef.current = false;
        setBusy("");
      }
    },
    [
      site,
      gh,
      requireOnline,
      remoteBlockedMessage,
      ownsActiveLease,
      adoptRunIntoState,
      syncThemeSwitchRun,
      announceProgress,
    ],
  );

  const [history, setHistory] = useState<PublishEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const historyReqRef = useRef(0);

  const loadHistory = useCallback(async () => {
    if (!site || remoteReason()) {
      setHistoryLoading(false);
      return;
    }
    const req = ++historyReqRef.current;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const entries = await listPublishes(gh(), site, 20);
      if (req === historyReqRef.current) setHistory(entries);
    } catch (e) {
      if (req === historyReqRef.current) {
        setHistoryError(e instanceof Error ? e.message : String(e));
        fail(e);
      }
    } finally {
      if (req === historyReqRef.current) setHistoryLoading(false);
    }
  }, [site, gh, fail, remoteReason]);

  const rollbackPlan = useCallback(
    async (sha: string): Promise<{ plan?: RollbackPlan; error?: string }> => {
      if (!site) return { error: "no site" };
      if (!requireOnline("rollback")) return { error: remoteBlockedMessage() };
      try {
        return { plan: await planRollbackInRepo(gh(), site, sha) };
      } catch (e) {
        return { error: e instanceof Error ? e.message : String(e) };
      }
    },
    [site, gh, remoteBlockedMessage],
  );

  const rollbackBusyRef = useRef(false);
  const openRollbackPrompt = useCallback((entry: PublishEntry, plan: RollbackPlan) => {
    setRollbackPrompt({ entry, plan });
  }, []);
  const closeRollbackPrompt = useCallback(() => setRollbackPrompt(null), []);

  const rollback = useCallback(
    async (
      sha: string,
      expectedBaseSha?: string,
    ): Promise<{
      ok: boolean;
      previousSha?: string;
      commitSha?: string;
      stage?: RunStage;
      warning?: string;
      error?: string;
    }> => {
      if (!site) {
        const message = t("recovery.unavailable");
        setError(message);
        return { ok: false, error: message };
      }
      if (!requireOnline("rollback")) return { ok: false, error: remoteBlockedMessage() };
      if (!ownsActiveLease(site)) {
        const message = t("lock.blockedAction");
        setError(message);
        return { ok: false, error: message };
      }
      if (rollbackBusyRef.current || busyRef.current !== "") {
        const message = t("recovery.busy");
        setError(message);
        return { ok: false, error: message };
      }
      rollbackBusyRef.current = true;
      setBusy("rollback");
      setError(null);
      const target = site;
      const pendingBeforeRollback = JSON.stringify(readPending(target.owner, target.repo));
      announceProgress({ stage: "queued", run: null }, target);
      try {
        let result: Awaited<ReturnType<typeof rollbackTo>>;
        try {
          result = await rollbackTo(gh(), target, sha, expectedBaseSha ? { expectedBaseSha } : undefined);
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e);
          // 失败确认弹窗可能因进度切换而关闭，错误必须同时进入全局横幅，不能随组件卸载丢失。
          setError(message);
          announceProgress(null, target);
          return { ok: false, error: message };
        }

        const partial = {
          ok: true,
          previousSha: result.previousSha,
          commitSha: result.commitSha,
        };
        // 回退提交期间若租约被接管，不能覆盖接管者页面状态；但如果共享草稿仍是回退前的旧快照
        //（新标签页没来得及改），清掉它们，否则接管者下次发布会基于旧草稿冲突或重放。
        if (!ownsActiveLease(target)) {
          const stored = readPending(target.owner, target.repo);
          if (JSON.stringify(stored) === pendingBeforeRollback) {
            clearPending(target.owner, target.repo);
            writePendingBase(target.owner, target.repo, null);
          }
          announceProgress(null, target);
          return partial;
        }
        // 提交已成功写进仓库：立即清空过期的本地待发布草稿，且之后的轮询或刷新失败绝不能吞掉 previousSha
        if (!clearPendingFor(target)) {
          announceProgress(null, target);
          return partial;
        }
        let finalStage: RunStage | undefined;
        let warning: string | undefined;
        let leaseLost = false;
        try {
          let run: RunInfo | null = null;
          const findDeadline = Date.now() + 60_000;
          while (!run && Date.now() < findDeadline) {
            if (!ownsActiveLease(target)) {
              leaseLost = true;
              break;
            }
            run = await getRunForCommit(gh(), site.owner, site.repo, result.commitSha).catch(() => null);
            if (!run) await sleep(1500);
          }
          if (leaseLost) {
            announceProgress(null, target);
            return partial;
          }
          if (run) {
            let activeRun: RunInfo = run;
            let pollFailures = 0;
            const pollDeadline = Date.now() + 300_000;
            while (activeRun.status !== "completed" && Date.now() < pollDeadline) {
              if (!ownsActiveLease(target)) {
                leaseLost = true;
                break;
              }
              const jobs = await getRunJobs(gh(), target.owner, target.repo, activeRun.id).catch(() => []);
              finalStage = runStage(activeRun, jobs);
              announceProgress({ stage: finalStage, run: activeRun }, target);
              await sleep(2500);
              if (!ownsActiveLease(target)) {
                leaseLost = true;
                break;
              }
              const nextRun = await getRun(gh(), site.owner, site.repo, activeRun.id).catch(() => null);
              if (nextRun) {
                activeRun = nextRun;
                pollFailures = 0;
              } else {
                pollFailures += 1;
                if (pollFailures >= 5) {
                  warning = "poll_error";
                  break;
                }
              }
            }
            if (leaseLost) {
              announceProgress(null, target);
              return partial;
            }
            const jobs = await getRunJobs(gh(), target.owner, target.repo, activeRun.id).catch(() => []);
            finalStage = runStage(activeRun, jobs);
            announceProgress({ stage: finalStage, run: activeRun }, target);
            if (activeRun.status !== "completed") {
              warning = warning ?? "poll_timeout";
            }
          } else {
            warning = "no_run";
          }
        } catch {
          warning = "poll_error";
        }

        if (!ownsActiveLease(target)) {
          announceProgress(null, target);
          return partial;
        }
        await loadState(target).catch(() => {
          warning = warning ?? "reload_error";
        });
        await loadHistory().catch(() => {});
        if (finalStage === "done") {
          setTimeout(() => {
            const cur = siteRef.current;
            if (
              cur &&
              cur.owner.toLowerCase() === target.owner.toLowerCase() &&
              cur.repo.toLowerCase() === target.repo.toLowerCase() &&
              progressRef.current?.stage === "done"
            ) {
              announceProgress(null, target);
            }
          }, 6000);
        } else if (finalStage !== "failed") {
          // 避免 no_run / poll_error / 超时 / cancelled 时底部进度条永久卡住
          announceProgress(null, target);
        }
        return {
          ok: true,
          previousSha: result.previousSha,
          commitSha: result.commitSha,
          ...(finalStage ? { stage: finalStage } : {}),
          ...(warning ? { warning } : {}),
        };
      } finally {
        rollbackBusyRef.current = false;
        setBusy("");
      }
    },
    [site, gh, loadState, loadHistory, ownsActiveLease, announceProgress, clearPendingFor, remoteBlockedMessage],
  );

  /** 最近一次换主题后的构建追踪：找到新 commit 对应的 run 并轮询到结束。 */
  useEffect(() => {
    const tracker = themeSwitch;
    if (!tracker || !site) return;
    if (tracker.siteKey !== `${site.owner}/${site.repo}`) return;
    if (tracker.run?.status === "completed") return;
    if (!online || needsLogin) return;
    const target = site;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const deadline = Date.now() + 6 * 60 * 1000;
    const poll = async () => {
      if (!alive) return;
      const current = themeSwitchRef.current;
      if (
        !current ||
        current.commitSha !== tracker.commitSha ||
        current.themeId !== tracker.themeId
      ) {
        return;
      }
      if (current.run?.status === "completed") return;
      const gh = ghRef.current;
      if (!gh) return;
      try {
        const next = current.run
          ? await getRun(gh, target.owner, target.repo, current.run.id)
          : await getRunForCommit(gh, target.owner, target.repo, current.commitSha);
        if (!alive) return;
        if (next) {
          syncThemeSwitchRun(next);
          adoptRunIntoState(next);
          if (next.status === "completed") return;
        }
      } catch {
        // 瞬时网络错误：继续等到 deadline
      }
      if (Date.now() < deadline) timer = setTimeout(() => void poll(), 3000);
    };
    timer = setTimeout(() => void poll(), tracker.run ? 3000 : 1200);
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [
    themeSwitch?.commitSha,
    themeSwitch?.themeId,
    themeSwitch?.run?.id,
    themeSwitch?.run?.status,
    site?.owner,
    site?.repo,
    online,
    needsLogin,
    syncThemeSwitchRun,
    adoptRunIntoState,
  ]);

  /** 重试构建后的 3 秒轮询：更新 progress、state.lastRun 与主题切换记录，结束或切站时自动停止。 */
  useEffect(() => {
    const watch = retryWatch;
    if (!watch || !site) return;
    if (watch.siteKey !== `${site.owner}/${site.repo}`) return;
    if (!online || needsLogin) return;
    const target = site;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;
    let seenActive = false;
    const startedAt = Date.now();
    const deadline = startedAt + 6 * 60 * 1000;
    const stop = () => {
      setRetryWatch((current) => (current === watch ? null : current));
    };
    const poll = async () => {
      if (!alive) return;
      if (Date.now() >= deadline) {
        if (progressRef.current?.run?.id === watch.runId) {
          announceProgress(null, target);
          setNotice(t("recovery.retryError.network"));
        }
        stop();
        return;
      }
      const gh = ghRef.current;
      if (!gh) return;
      if (!onlineRef.current || !getToken()) {
        stop();
        return;
      }
      try {
        const next = await getRun(gh, target.owner, target.repo, watch.runId);
        if (!alive) return;
        failures = 0;
        const oldFailure =
          next.status === "completed" &&
          next.conclusion === "failure" &&
          next.updatedAt === watch.previousUpdatedAt;
        if (!oldFailure) seenActive = true;
        if (oldFailure && !seenActive && Date.now() - startedAt <= 30_000) {
          timer = setTimeout(() => void poll(), 3000);
          return;
        }
        const jobs = await getRunJobs(gh, target.owner, target.repo, next.id).catch(() => []);
        if (!alive) return;
        const stage = runStage(next, jobs);
        adoptRunIntoState(next);
        syncThemeSwitchRun(next);
        if (progressRef.current?.run?.id === next.id) {
          announceProgress({ stage, run: next }, target);
        }
        if (next.status === "completed") {
          if (next.conclusion === "success") {
            setTimeout(() => {
              if (progressRef.current?.run?.id === next.id && progressRef.current.stage === "done") {
                announceProgress(null, siteRef.current ?? target);
              }
            }, 6000);
          }
          stop();
          return;
        }
      } catch {
        if (!alive) return;
        failures += 1;
        if (failures >= 3) {
          if (progressRef.current?.run?.id === watch.runId) {
            announceProgress(null, target);
            setNotice(t("recovery.retryError.network"));
          }
          stop();
          return;
        }
      }
      timer = setTimeout(() => void poll(), 3000);
    };
    timer = setTimeout(() => void poll(), 3000);
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [
    retryWatch,
    site,
    online,
    needsLogin,
    adoptRunIntoState,
    syncThemeSwitchRun,
    announceProgress,
  ]);

  const displayedRun = progress?.run ?? state?.lastRun ?? null;
  const failedDisplayedRun = isFailedRun(displayedRun) ? displayedRun : null;

  /** 失败构建出现时读取发布历史与近期构建，找出上一可用版本（只读，不自动回退）。 */
  useEffect(() => {
    if (!failedDisplayedRun) {
      recoveryReqRef.current += 1;
      setRecovery(null);
      return;
    }
    const failedSha = failedDisplayedRun.sha ?? stateRef.current?.headSha ?? null;
    if (!failedSha) {
      setRecovery({ sha: null, loading: false, previous: null, unavailable: "no-history" });
      return;
    }
    if (!site || !online || needsLogin || !ghRef.current) return;
    const target = site;
    const requestId = ++recoveryReqRef.current;
    setRecovery({ sha: failedSha, loading: true, previous: null, unavailable: null });
    void (async () => {
      try {
        const tracked = themeSwitchRef.current;
        // 只有确实可切回另一套主题（有效且不同于当前主题的 previousThemeId）才按换主题失败处理；
        // “更新主题文件”失败仍走普通内容恢复。
        const backTheme = previousThemeForFailure(tracked, failedDisplayedRun, target.manifest.id ?? null);
        if (backTheme) {
          if (requestId === recoveryReqRef.current) {
            setRecovery({ sha: failedSha, loading: false, previous: null, unavailable: "theme-switch" });
          }
          return;
        }
        const gh = ghRef.current;
        if (!gh) return;
        const [entries, runs] = await Promise.all([
          listPublishes(gh, target, 60),
          listRuns(gh, target.owner, target.repo, { branch: target.branch, limit: 60 }),
        ]);
        if (requestId !== recoveryReqRef.current) return;
        const failedShas = new Set<string>([failedSha]);
        for (const sha of unsuccessfulRunShas(runs)) failedShas.add(sha);
        const selection = findPreviousUsableVersion(entries, failedSha, {
          failedShas,
          successfulShas: successfulRunShas(runs),
          currentThemeId: target.manifest.id ?? null,
          themeIdOf: (entry) => themeIdFromCommitMessage(entry.message),
        });
        if (requestId !== recoveryReqRef.current) return;
        setRecovery({
          sha: failedSha,
          loading: false,
          previous: selection.entry,
          unavailable: selection.entry ? null : selection.reason ?? "no-previous",
        });
      } catch {
        if (requestId !== recoveryReqRef.current) return;
        setRecovery({ sha: failedSha, loading: false, previous: null, unavailable: "error" });
      }
    })();
  }, [
    failedDisplayedRun?.id,
    failedDisplayedRun?.sha,
    failedDisplayedRun?.status,
    failedDisplayedRun?.conclusion,
    failedDisplayedRun?.updatedAt,
    site?.owner,
    site?.repo,
    site?.branch,
    state?.headSha,
    online,
    needsLogin,
    themeSwitch?.commitSha,
  ]);

  const reported = useRef(new Map<string, string>());

  const createIssue = useCallback(
    async (title: string, body: string, key: string): Promise<IssueResult> => {
      if (!requireOnline("publish")) return { ok: false, message: remoteBlockedMessage() };
      const remembered = reported.current.get(key);
      if (remembered) return { ok: true, url: remembered, existed: true };

      const findExisting = async (): Promise<string | null> => {
        const query = new URLSearchParams({ q: `repo:${ISSUE_REPO.owner}/${ISSUE_REPO.repo} in:title "${title}"` });
        const found = await gh().request<{ items: { html_url: string; title: string }[] }>(
          "GET",
          `/search/issues?${query.toString()}`,
        );
        return found.items.find((item) => item.title === title)?.html_url ?? null;
      };

      try {
        const existing = await findExisting();
        if (existing) {
          reported.current.set(key, existing);
          return { ok: true, url: existing, existed: true };
        }
        const created = await gh().request<{ html_url: string }>(
          "POST",
          `/repos/${ISSUE_REPO.owner}/${ISSUE_REPO.repo}/issues`,
          { title, body },
        );
        reported.current.set(key, created.html_url);
        return { ok: true, url: created.html_url, existed: false };
      } catch (e) {
        // 搜索索引有延迟，可能刚开过一条又搜不到；422/403 时再查一次
        const retry = await findExisting().catch(() => null);
        if (retry) {
          reported.current.set(key, retry);
          return { ok: true, url: retry, existed: true };
        }
        return { ok: false, message: e instanceof Error ? e.message : String(e) };
      }
    },
    [gh, remoteBlockedMessage],
  );

  /** 用户主动提交的反馈：不做标题去重，直接用当前用户 token 在主仓开一条 issue。 */
  const submitFeedback = useCallback(
    async (title: string, body: string): Promise<IssueResult> => {
      if (!requireOnline("publish")) return { ok: false, message: remoteBlockedMessage() };
      const request: IssueRequest = (method, path, payload) => gh().request(method, path, payload);
      return submitFeedbackIssue(request, title, body);
    },
    [gh, remoteBlockedMessage],
  );

  const checkStarred = useCallback(async (): Promise<boolean | null> => {
    const request: StarRequest = (method, path, payload) => gh().request(method, path, payload);
    return fetchStarred(request);
  }, [gh]);

  const starRepository = useCallback(async (): Promise<{ ok: boolean }> => {
    if (!requireOnline("publish")) return { ok: false };
    const request: StarRequest = (method, path, payload) => gh().request(method, path, payload);
    return putStar(request);
  }, [gh, requireOnline, remoteBlockedMessage]);

  const applyPendingSnapshot = useCallback(
    (target: SiteRef, changes: Change[], baseSha: string | null) => {
      const active = siteRef.current;
      if (!active || !sameSite(active, target)) return;
      const clean = sanitizePendingChanges(active.manifest, changes);
      pendingBaseRef.current = clean.length > 0 ? baseSha : null;
      pendingRef.current = clean;
      setPending(clean);
      const fresh = freshStateRef.current;
      if (fresh) {
        const nextState = applyPendingChanges(fresh, clean);
        stateRef.current = nextState;
        setState(nextState);
      }
    },
    [],
  );

  const syncPendingFromStorage = useCallback(
    (target: SiteRef) => {
      const active = siteRef.current;
      if (!active || !sameSite(active, target)) return;
      applyPendingSnapshot(
        target,
        readPending(active.owner, active.repo),
        readPendingBase(active.owner, active.repo),
      );
    },
    [applyPendingSnapshot],
  );

  const syncAfterTakeover = useCallback(
    async (target: Site) => {
      try {
        await loadState(target, { useStorageOnly: true });
      } catch (error) {
        console.warn("[colophon] sync after takeover failed", error);
        syncPendingFromStorage(target);
      }
      remoteUpdateRef.current = null;
      setRemoteUpdate(null);
      setPeerPublish(null);
    },
    [loadState, syncPendingFromStorage],
  );

  const takeOverEditing = useCallback(async () => {
    const target = siteRef.current;
    if (!target || phaseRef.current !== "ready") return;
    if (peerPublishRef.current?.active) return;
    const lease = await claimLease(target.owner, target.repo, tabIdRef.current, { force: true });
    if (!sameSite(siteRef.current, target) || phaseRef.current !== "ready") {
      if (lease) releaseLease(target.owner, target.repo, tabIdRef.current, lease.epoch);
      return;
    }
    if (!lease) {
      const active = activeLease(target.owner, target.repo);
      setLock({ status: "blocked", ownerTabId: active?.tabId ?? "unknown" });
      return;
    }
    leaseRef.current = { owner: target.owner, repo: target.repo, epoch: lease.epoch };
    setLock({ status: "active" });
    setPeerPublish(null);
    broadcast({
      type: "lease",
      tabId: tabIdRef.current,
      site: { owner: target.owner, repo: target.repo },
      action: "takeover",
      lease,
    });
    await syncAfterTakeover(target);
  }, [setLock, broadcast, syncAfterTakeover]);

  const refreshFromRemote = useCallback(async () => {
    const target = siteRef.current;
    if (!target || busyRef.current !== "") return;
    if (!requireOnline("refresh")) return;
    setBusy("refresh");
    try {
      await loadState(target);
      setNotice(t("remoteUpdate.done"));
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  }, [loadState, fail]);

  const handlePeerSite = useCallback(
    async (ref: SiteRef | null) => {
      if (!ref) return;
      const current = siteRef.current;
      if (!current || sameSite(current, ref)) return;
      if (phaseRef.current !== "ready") return;
      if (tabLockRef.current.status === "active") {
        setNotice(t("sync.siteChangedByPeer", { repo: ref.repo }));
        return;
      }
      if (syncSiteInProgressRef.current) return;
      syncSiteInProgressRef.current = true;
      try {
        const client = ghRef.current;
        if (!client) return;
        const connected = await connectSite(client, ref.owner, ref.repo);
        // 先读完目标站点内容再切换；失败时本标签页仍留在旧站点，不出现两个站点的混合状态。
        await openConnected(connected, { remember: false });
        cancelPendingConflict();
        siteSyncUntilRef.current = Date.now() + 700;
        setPeerPublish(null);
        // 跟随切站后旧站点的编辑页/资料页不能继续挂载着旧表单，回到新站点概览
        resetHashRoute();
        setNotice(t("sync.siteFollowed", { repo: connected.repo }));
      } catch (error) {
        console.warn("[colophon] failed to follow site change", error);
        fail(error);
      } finally {
        syncSiteInProgressRef.current = false;
      }
    },
    [cancelPendingConflict, openConnected, fail],
  );

  // 站点 / 登录阶段变化时申领编辑租约，离开时释放
  useEffect(() => {
    if (phase !== "ready" || !site) {
      releaseOwnedLease();
      setPeerPublish(null);
      if (phase !== "ready") setLock({ status: "claiming" });
      return;
    }
    let cancelled = false;
    const target = site;
    const run = async () => {
      const wait = Math.max(0, siteSyncUntilRef.current - Date.now());
      if (wait > 0) await sleep(wait);
      if (cancelled) return;
      if (phaseRef.current !== "ready" || !sameSite(siteRef.current, target)) return;
      setLock({ status: "claiming" });
      const lease = await claimLease(target.owner, target.repo, tabIdRef.current, { force: false });
      if (cancelled || phaseRef.current !== "ready" || !sameSite(siteRef.current, target)) {
        if (lease) releaseLease(target.owner, target.repo, tabIdRef.current, lease.epoch);
        return;
      }
      if (lease) {
        leaseRef.current = { owner: target.owner, repo: target.repo, epoch: lease.epoch };
        setLock({ status: "active" });
        setPeerPublish(null);
        broadcast({
          type: "lease",
          tabId: tabIdRef.current,
          site: { owner: target.owner, repo: target.repo },
          action: "claim",
          lease,
        });
      } else {
        leaseRef.current = null;
        const active = activeLease(target.owner, target.repo);
        setLock({ status: "blocked", ownerTabId: active?.tabId ?? "unknown" });
      }
    };
    void run();
    return () => {
      cancelled = true;
      releaseOwnedLease();
    };
  }, [phase, site?.owner, site?.repo, leaseAttempt, releaseOwnedLease, setLock, broadcast]);

  // 持有租约期间定时心跳续约
  useEffect(() => {
    if (phase !== "ready" || !site || tabLock.status !== "active") return;
    const target = site;
    const beat = () => {
      const held = leaseRef.current;
      if (!held || !sameSite(held, target)) return;
      const current = readLease(target.owner, target.repo);
      if (!current || current.tabId !== tabIdRef.current || current.epoch !== held.epoch) {
        leaseRef.current = null;
        const active = activeLease(target.owner, target.repo);
        setLock({ status: "blocked", ownerTabId: active?.tabId ?? "unknown" });
        return;
      }
      const next = renewLease(target.owner, target.repo, tabIdRef.current, held.epoch);
      if (!next) {
        leaseRef.current = null;
        setLock({ status: "blocked", ownerTabId: "unknown" });
      }
    };
    const id = window.setInterval(beat, HEARTBEAT_MS);
    return () => window.clearInterval(id);
  }, [phase, site?.owner, site?.repo, tabLock.status, setLock]);

  // 租约过期或占用标签页关闭后自动接续；同时响应重新聚焦
  useEffect(() => {
    if (phase !== "ready" || !site || tabLock.status !== "blocked") return;
    const target = site;
    let stopped = false;
    const check = async () => {
      if (stopped || tabLockRef.current.status !== "blocked" || phaseRef.current !== "ready") return;
      if (!sameSite(siteRef.current, target)) return;
      if (siteSyncUntilRef.current > Date.now()) return;
      const current = activeLease(target.owner, target.repo);
      if (current && current.tabId !== tabIdRef.current) {
        if (tabLockRef.current.status === "blocked" && tabLockRef.current.ownerTabId !== current.tabId) {
          setLock({ status: "blocked", ownerTabId: current.tabId });
        }
        return;
      }
      if (current && current.tabId === tabIdRef.current) {
        leaseRef.current = { owner: target.owner, repo: target.repo, epoch: current.epoch };
        setLock({ status: "active" });
        setPeerPublish(null);
        await syncAfterTakeover(target);
        return;
      }
      const lease = await claimLease(target.owner, target.repo, tabIdRef.current, { force: false });
      if (stopped) {
        if (lease) releaseLease(target.owner, target.repo, tabIdRef.current, lease.epoch);
        return;
      }
      if (lease) {
        leaseRef.current = { owner: target.owner, repo: target.repo, epoch: lease.epoch };
        setLock({ status: "active" });
        setPeerPublish(null);
        broadcast({
          type: "lease",
          tabId: tabIdRef.current,
          site: { owner: target.owner, repo: target.repo },
          action: "claim",
          lease,
        });
        await syncAfterTakeover(target);
      }
    };
    const id = window.setInterval(() => void check(), 1500);
    const onWake = () => {
      if (document.visibilityState !== "hidden") void check();
    };
    window.addEventListener("focus", onWake);
    document.addEventListener("visibilitychange", onWake);
    return () => {
      stopped = true;
      window.clearInterval(id);
      window.removeEventListener("focus", onWake);
      document.removeEventListener("visibilitychange", onWake);
    };
  }, [phase, site?.owner, site?.repo, tabLock.status, setLock, broadcast, syncAfterTakeover]);

  // 跨标签页广播 + storage 兜底
  useEffect(() => {
    const onMessage = (message: TabMessage) => {
      if (!message || message.tabId === tabIdRef.current) return;
      const current = siteRef.current;
      if (message.type === "site") {
        void handlePeerSite(message.site);
        return;
      }
      if (!current || !sameSite(current, message.site)) return;
      if (message.type === "pending") {
        if (tabLockRef.current.status !== "active") {
          applyPendingSnapshot(message.site, message.changes, message.baseSha);
        }
        return;
      }
      if (message.type === "publish") {
        if (tabLockRef.current.status === "blocked") {
          setPeerPublish(message.active ? { active: true, stage: message.stage ?? null } : null);
        } else if (!message.active) {
          setPeerPublish(null);
        }
        return;
      }
      if (message.type === "lease") {
        const lease = activeLease(current.owner, current.repo);
        if (tabLockRef.current.status === "active") {
          const held = leaseRef.current;
          if (!held || !lease || lease.tabId !== tabIdRef.current || lease.epoch !== held.epoch) {
            leaseRef.current = null;
            setPeerPublish(null);
            setLock({ status: "blocked", ownerTabId: lease?.tabId ?? message.tabId });
          }
        } else if (tabLockRef.current.status === "blocked" && lease && lease.tabId !== tabIdRef.current) {
          const ownerChanged = tabLockRef.current.ownerTabId !== lease.tabId;
          if (ownerChanged) {
            setLock({ status: "blocked", ownerTabId: lease.tabId });
          }
          if (message.action === "takeover" || ownerChanged) {
            setPeerPublish(null);
          }
        }
        return;
      }
      if (message.type === "remote") {
        const localHead = stateRef.current?.headSha;
        if (tabLockRef.current.status === "active" && localHead && localHead !== message.headSha) {
          const next: RemoteUpdateState = { remoteSha: message.headSha, baseSha: localHead };
          remoteUpdateRef.current = next;
          setRemoteUpdate(next);
        }
      }
    };
    const channel = openSyncChannel(onMessage);
    channelRef.current = channel;

    const onStorage = (event: StorageEvent) => {
      const current = siteRef.current;
      if (event.key === SITE_KEY) {
        void handlePeerSite(parseSiteKey(event.newValue));
        return;
      }
      if (!current) return;
      if (
        event.key === pendingKey(current.owner, current.repo) ||
        event.key === pendingBaseKey(current.owner, current.repo)
      ) {
        if (tabLockRef.current.status !== "active") syncPendingFromStorage(current);
        return;
      }
      if (event.key === leaseKey(current.owner, current.repo)) {
        const lease = activeLease(current.owner, current.repo);
        if (tabLockRef.current.status === "active") {
          const held = leaseRef.current;
          if (!held || !lease || lease.tabId !== tabIdRef.current || lease.epoch !== held.epoch) {
            leaseRef.current = null;
            setPeerPublish(null);
            setLock({ status: "blocked", ownerTabId: lease?.tabId ?? "unknown" });
          }
        } else if (tabLockRef.current.status === "blocked") {
          if (lease && lease.tabId !== tabIdRef.current && tabLockRef.current.ownerTabId !== lease.tabId) {
            setLock({ status: "blocked", ownerTabId: lease.tabId });
            setPeerPublish(null);
          }
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      channel?.close();
      if (channelRef.current === channel) channelRef.current = null;
    };
  }, [handlePeerSite, syncPendingFromStorage, applyPendingSnapshot, setLock]);

  // 窗口重新聚焦 / 切回标签页时检查远端 HEAD，只提示、不自动覆盖正在编辑的表单
  useEffect(() => {
    if (phase !== "ready" || !site || tabLock.status !== "active") return;
    const target = site;
    const check = async () => {
      if (phaseRef.current !== "ready" || !sameSite(siteRef.current, target)) return;
      if (tabLockRef.current.status !== "active" || !ownsActiveLease(target)) return;
      if (publishStateRef.current.active) return;
      const now = Date.now();
      if (now - remoteCheckAtRef.current < REMOTE_CHECK_THROTTLE_MS) return;
      remoteCheckAtRef.current = now;
      try {
        const head = await getBranchHead(gh(), target);
        if (!sameSite(siteRef.current, target) || tabLockRef.current.status !== "active") return;
        const localHead = stateRef.current?.headSha;
        if (!localHead) return;
        if (head !== localHead) {
          const next: RemoteUpdateState = { remoteSha: head, baseSha: localHead };
          remoteUpdateRef.current = next;
          setRemoteUpdate(next);
        } else if (remoteUpdateRef.current) {
          remoteUpdateRef.current = null;
          setRemoteUpdate(null);
        }
      } catch {
        // 网络失败静默，不打扰正在编辑的用户
      }
    };
    const onFocus = () => void check();
    const onVisibility = () => {
      if (document.visibilityState === "visible") void check();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [phase, site?.owner, site?.repo, tabLock.status, gh, ownsActiveLease]);

  useEffect(() => {
    const onPageHide = () => {
      pageHiddenRef.current = true;
      releaseOwnedLease();
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted && !pageHiddenRef.current) return;
      pageHiddenRef.current = false;
      if (phaseRef.current !== "ready" || !siteRef.current) return;
      // 从 bfcache 返回时租约已在 pagehide 释放：重新走一遍申领，不能假装仍是 active。
      setPeerPublish(null);
      setLock({ status: "claiming" });
      setLeaseAttempt((n) => n + 1);
    };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [releaseOwnedLease, setLock]);

  return {
    phase,
    online,
    needsLogin,
    remoteReady: online && !needsLogin,
    remoteBlockedReason: !online ? t("offline.blocked") : needsLogin ? t("login.required") : null,
    user,
    site,
    state,
    setup,
    themes,
    themeCapabilities,
    ensureThemes,
    themesLoading,
    themesError,
    pending,
    busy,
    error,
    notice,
    dismissNotice: () => setNotice(null),
    progress,
    tabLock,
    peerPublish,
    takeOverEditing,
    remoteUpdate,
    refreshFromRemote,
    conflict,
    resolveConflict,
    refresh,
    desktopAuth,
    cancelDesktopLogin,
    openDesktopAuthPage,
    login,
    logout,
    create,
    connect,
    checkRepo,
    listSites,
    openSite,
    startSetup,
    cancelSetup,
    beginFormSession,
    saveProfile,
    savePost,
    deletePost,
    saveNote,
    deleteNote,
    discardNoteDraft,
    saveProject,
    deleteProject,
    switchTheme,
    uploadImage,
    updateOptions,
    publishNow,
    clearError: () => setError(null),
    runJobs,
    refreshRun,
    retryBuild,
    retryingRunId:
      retryWatch && site && retryWatch.siteKey === `${site.owner}/${site.repo}` ? retryWatch.runId : null,
    themeSwitch,
    recovery,
    history,
    historyLoading,
    historyError,
    loadHistory,
    dismissProgress,
    loadActivity,
    rollbackPlan,
    rollback,
    rollbackPrompt,
    openRollbackPrompt,
    closeRollbackPrompt,
    createIssue,
    submitFeedback,
    checkStarred,
    starRepository,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resetHashRoute(): void {
  if (!location.hash || location.hash === "#/") return;
  history.replaceState(history.state, "", `${location.pathname}${location.search}#/`);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      resolve(result.includes(",") ? result.slice(result.indexOf(",") + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.readAsDataURL(file);
  });
}
