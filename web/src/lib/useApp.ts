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
  postChange,
  profileChange,
  projectChange,
  publish,
  removePostChange,
  removeProjectChange,
  runStage,
  type Change,
  type GitHubUser,
  type RunInfo,
  type RunStage,
  type Site,
  type SiteSummary,
  type SiteState,
  type Post,
  type Profile,
  type Project,
  type ThemeInfo,
  getThemeRegistry,
  listSites as listUserSites,
  applyPendingChanges,
  applyTheme,
  loadSiteState,
  uploadImage as uploadImageToRepo,
  updateOptions as updateOptionsInRepo,
  listPublishes,
  planRollback as planRollbackInRepo,
  rollbackTo,
  sanitizePendingChanges,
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
import { clearAllCache, readCache, writeCache } from "./cache";
import { clearAllPending, clearPending, readPending, writePending } from "./pending";
import { clearToken, getToken, handleCallback, startLogin } from "./session";
import { useBeforeUnload } from "./useUnsavedGuard";

export type Phase = "boot" | "login" | "setup" | "ready";

export interface SetupInfo {
  login: string;
  userSiteExists: boolean;
  userSiteIsColophon: boolean;
}

export interface PublishProgress {
  stage: RunStage;
  run: RunInfo | null;
}

export interface AppApi {
  phase: Phase;
  user: GitHubUser | null;
  site: Site | null;
  state: SiteState | null;
  setup: SetupInfo | null;
  themes: ThemeInfo[];
  ensureThemes: () => Promise<void>;
  pending: Change[];
  busy: string;
  error: string | null;
  progress: PublishProgress | null;
  refresh: () => Promise<void>;
  login: () => void;
  logout: () => void;
  create: (repoName: string, themeId: string) => Promise<boolean>;
  connect: (repoName: string) => Promise<void>;
  checkRepo: (repoName: string) => Promise<boolean>;
  listSites: () => Promise<SiteSummary[]>;
  openSite: (owner: string, repo: string) => Promise<boolean>;
  startSetup: () => Promise<void>;
  cancelSetup: () => void;
  saveProfile: (profile: Profile) => void;
  savePost: (post: Post) => void;
  deletePost: (slug: string) => void;
  saveProject: (project: Project) => void;
  deleteProject: (slug: string) => void;
  switchTheme: (themeId: string) => Promise<boolean>;
  uploadImage: (file: File, context?: UploadContext) => Promise<string | null>;
  updateOptions: (options: Record<string, unknown>) => Promise<boolean>;
  publishNow: () => Promise<void>;
  clearError: () => void;
  /** 某次构建的 job 与 step（失败时用来定位哪一步炸了） */
  runJobs: (runId: number) => Promise<RunJobInfo[] | null>;
  /** 仅刷新单次构建的状态并更新 lastRun，不清空待发布草稿 */
  refreshRun: (runId: number) => Promise<RunInfo | null>;
  history: PublishEntry[];
  loadHistory: () => Promise<void>;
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
  /** 用学生自己的 token 在我们的公开仓库开一条 issue；同标题已存在就返回那条 */
  createIssue: (title: string, body: string, key: string) => Promise<IssueResult>;
}

const SITE_KEY = "colophon.site";

function rememberSite(site: Site): void {
  localStorage.setItem(SITE_KEY, `${site.owner}/${site.repo}`);
}

function rememberedSite(): { owner: string; repo: string } | null {
  const raw = localStorage.getItem(SITE_KEY);
  if (!raw) return null;
  const [owner, repo] = raw.split("/");
  return owner && repo ? { owner, repo } : null;
}

export function useApp(): AppApi {
  const [phase, setPhase] = useState<Phase>("boot");
  const [user, setUser] = useState<GitHubUser | null>(null);
  const [site, setSite] = useState<Site | null>(null);
  const [state, setState] = useState<SiteState | null>(null);
  const [setup, setSetup] = useState<SetupInfo | null>(null);
  const [themes, setThemes] = useState<ThemeInfo[]>([]);
  const [pending, setPending] = useState<Change[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<PublishProgress | null>(null);

  const ghRef = useRef<GitHub | null>(null);
  const siteRef = useRef<Site | null>(null);
  const pendingRef = useRef<Change[]>([]);
  siteRef.current = site;
  pendingRef.current = pending;

  useBeforeUnload(pending.length > 0);

  const gh = useCallback((): GitHub => {
    if (!ghRef.current) throw new Error("not signed in");
    return ghRef.current;
  }, []);

  const fail = useCallback((e: unknown) => {
    (globalThis as unknown as { __lastError?: unknown }).__lastError = e;
    console.error("[colophon]", e);
    if (e instanceof CoreError) setError(e.message);
    else if (e instanceof Error) setError(e.message);
    else setError(String(e));
  }, []);

  const restorePending = useCallback((target: Site, fresh: SiteState, fallback?: Change[]) => {
    const stored = readPending(target.owner, target.repo);
    const source = stored.length > 0 ? stored : (fallback ?? []);
    const clean = sanitizePendingChanges(target.manifest, source);
    if (JSON.stringify(clean) !== JSON.stringify(stored)) {
      writePending(target.owner, target.repo, clean);
    }
    return { pending: clean, state: applyPendingChanges(fresh, clean) };
  }, []);

  const loadState = useCallback(async (target: Site, opts?: { clearPending?: boolean }) => {
    const next = await getSite(gh(), target);
    writeCache(target, next);
    if (opts?.clearPending) {
      clearPending(target.owner, target.repo);
      setPending([]);
      setState(next);
      return next;
    }
    const sameActive =
      siteRef.current &&
      siteRef.current.owner.toLowerCase() === target.owner.toLowerCase() &&
      siteRef.current.repo.toLowerCase() === target.repo.toLowerCase();
    const restored = restorePending(target, next, sameActive ? pendingRef.current : undefined);
    setPending(restored.pending);
    setState(restored.state);
    return restored.state;
  }, [gh, restorePending]);

  const locate = useCallback(async (client: GitHub, login: string) => {
    // 先回到上次用的站点：项目站的地址不是 <login>.github.io，只靠探测根仓库会找不到
    const remembered = rememberedSite();
    if (remembered && remembered.owner.toLowerCase() === login.toLowerCase()) {
      try {
        const connected = await connectSite(client, remembered.owner, remembered.repo);
        setSite(connected);
        await loadState(connected);
        setPhase("ready");
        return;
      } catch {
        localStorage.removeItem(SITE_KEY);
      }
    }

    const rootRepo = userSiteRepo(login);
    const exists = await getRepo(client, login, rootRepo);

    if (exists) {
      try {
        const connected = await connectSite(client, login, rootRepo);
        rememberSite(connected);
        setSite(connected);
        await loadState(connected);
        setPhase("ready");
        return;
      } catch (e) {
        if (!(e instanceof CoreError) || e.code !== "not_colophon_site") throw e;
        setSetup({ login, userSiteExists: true, userSiteIsColophon: false });
        setPhase("setup");
        return;
      }
    }

    // 根地址不是 Colophon 站时，再看看默认的项目站名字
    try {
      const suggested = await connectSite(client, login, SUGGESTED_REPO);
      rememberSite(suggested);
      setSite(suggested);
      await loadState(suggested);
      setPhase("ready");
      return;
    } catch {
      // 没有就是没有，继续走建站
    }

    setSetup({ login, userSiteExists: false, userSiteIsColophon: false });
    setPhase("setup");
  }, [loadState]);

  const boot = useCallback(async () => {
    setBusy("boot");
    try {
      const token = await handleCallback();
      const freshLogin = token !== null;
      const current = token ?? getToken();
      if (!current) {
        setPhase("login");
        return;
      }
      const client = new GitHub({ token: current });
      ghRef.current = client;

      // 先用上一次的快照渲染，网络请求在后台跑；刚完成新登录时跳过本地缓存，先验明登录身份防公用电脑串号
      const remembered = rememberedSite();
      const cached = !freshLogin && remembered ? readCache(remembered.owner, remembered.repo) : null;
      if (cached) {
        const restored = restorePending(cached.site, cached.state);
        setSite(cached.site);
        setPending(restored.pending);
        setState(restored.state);
        setPhase("ready");
      }

      // 记得上次的站点时，一次 GraphQL 就能拿到用户、站点和全部内容；必须核对登录人与仓库归属一致
      if (remembered) {
        try {
          const loaded = await loadSiteState(client, remembered.owner, remembered.repo);
          if (loaded) {
            if (loaded.user.login.toLowerCase() !== loaded.site.owner.toLowerCase()) {
              localStorage.removeItem(SITE_KEY);
              clearAllPending();
              clearAllCache();
              setSite(null);
              setState(null);
              setPending([]);
              setUser(loaded.user);
              await locate(client, loaded.user.login);
              return;
            }
            const restored = restorePending(loaded.site, loaded.state);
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
        localStorage.removeItem(SITE_KEY);
        clearAllPending();
        clearAllCache();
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
      // 只有权限真的失效才登出；网络抖一下不应该把人踢回登录页
      const unauthorized = e instanceof CoreError && (e.code === "unauthorized" || e.code === "forbidden");
      if (unauthorized) clearToken();
      setPhase("login");
      fail(e);
    } finally {
      setBusy("");
    }
  }, [fail, locate, restorePending]);

  useEffect(() => {
    void boot();
  }, [boot]);

  const ensureThemes = useCallback(async () => {
    if (themes.length > 0) return;
    try {
      setThemes(await getThemeRegistry(gh(), THEMES.owner, THEMES.repo));
    } catch {
      // 主题列表加载失败不影响建站以外的功能
    }
  }, [themes.length, gh]);

  const login = useCallback(() => startLogin(), []);

  const logout = useCallback(() => {
    clearToken();
    localStorage.removeItem(SITE_KEY);
    clearAllPending();
    clearAllCache();
    setAnalyticsKey("");
    ghRef.current = null;
    setUser(null);
    setSite(null);
    setState(null);
    setSetup(null);
    setPending([]);
    setPhase("login");
  }, []);

  const refresh = useCallback(async () => {
    if (!site) return;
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
    setBusy("create");
    setError(null);
    try {
      const created = await createSite(gh(), {
        skeleton: SKELETON,
        themes: THEMES,
        themeId: themeId || DEFAULT_THEME,
        repoName,
      });
      rememberSite(created);
      setSite(created);
      await loadState(created, { clearPending: true });
      setSetup(null);
      setPhase("ready");
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      setBusy("");
    }
  }, [gh, loadState, fail]);

  const connect = useCallback(async (repoName: string) => {
    if (!user) return;
    setBusy("connect");
    setError(null);
    try {
      const connected = await connectSite(gh(), user.login, repoName);
      rememberSite(connected);
      setSite(connected);
      await loadState(connected);
      setSetup(null);
      setPhase("ready");
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  }, [gh, user, loadState, fail]);

  const checkRepo = useCallback(async (repoName: string) => {
    if (!user) return false;
    const repo = await getRepo(gh(), user.login, repoName);
    return repo !== null;
  }, [gh, user]);

  const listSites = useCallback(async (): Promise<SiteSummary[]> => {
    return listUserSites(gh());
  }, [gh]);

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
      setBusy("switch");
      setError(null);
      try {
        const connected = await connectSite(gh(), owner, repo);
        rememberSite(connected);
        setSite(connected);
        await loadState(connected);
        setSetup(null);
        setPhase("ready");
        return true;
      } catch (e) {
        fail(e);
        return false;
      } finally {
        setBusy("");
      }
    },
    [gh, loadState, fail],
  );

  const startSetup = useCallback(async () => {
    if (!user) return;
    setBusy("setup");
    setError(null);
    try {
      const root = await getRepo(gh(), user.login, userSiteRepo(user.login));
      setSetup({ login: user.login, userSiteExists: root !== null, userSiteIsColophon: false });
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

  const stage = useCallback((change: Change) => {
    setPending((prev) => {
      const next = [...prev.filter((item) => item.path !== change.path), change];
      const active = siteRef.current;
      if (active) writePending(active.owner, active.repo, next);
      return next;
    });
  }, []);

  const saveProfile = useCallback((profile: Profile) => {
    if (!site) return;
    stage(profileChange(site.manifest, profile));
    setState((prev) => (prev ? { ...prev, profile } : prev));
  }, [site, stage]);

  const savePost = useCallback((post: Post) => {
    if (!site) return;
    stage(postChange(site.manifest, post));
    setState((prev) => {
      if (!prev) return prev;
      const posts = prev.posts.filter((item) => item.slug !== post.slug);
      return { ...prev, posts: [...posts, post].sort((a, b) => b.published.localeCompare(a.published)) };
    });
  }, [site, stage]);

  const deletePost = useCallback((slug: string) => {
    if (!site) return;
    stage(removePostChange(site.manifest, slug));
    setState((prev) => (prev ? { ...prev, posts: prev.posts.filter((item) => item.slug !== slug) } : prev));
  }, [site, stage]);

  const saveProject = useCallback((project: Project) => {
    if (!site) return;
    stage(projectChange(site.manifest, project));
    setState((prev) => {
      if (!prev) return prev;
      const projects = prev.projects.filter((item) => item.slug !== project.slug);
      return {
        ...prev,
        projects: [...projects, project].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)),
      };
    });
  }, [site, stage]);

  const deleteProject = useCallback((slug: string) => {
    if (!site) return;
    stage(removeProjectChange(site.manifest, slug));
    setState((prev) => (prev ? { ...prev, projects: prev.projects.filter((item) => item.slug !== slug) } : prev));
  }, [site, stage]);

  const switchTheme = useCallback(async (themeId: string): Promise<boolean> => {
    if (!site) return false;
    setBusy("theme");
    setError(null);
    try {
      const next = await applyTheme(gh(), site, { themes: THEMES, themeId });
      setSite(next);
      await loadState(next, { clearPending: true });
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      setBusy("");
    }
  }, [site, gh, loadState, fail]);

  const uploadImage = useCallback(async (file: File, context?: UploadContext): Promise<string | null> => {
    if (!site) return null;
    setBusy("upload");
    setError(null);
    try {
      const base64 = await fileToBase64(file);
      const path = await uploadImageToRepo(gh(), site, {
        name: file.name,
        base64,
        ...(context?.title ? { title: context.title } : {}),
        ...(context?.date ? { date: context.date } : {}),
      });
      await loadState(site);
      return path;
    } catch (e) {
      fail(e);
      return null;
    } finally {
      setBusy("");
    }
  }, [site, gh, loadState, fail]);

  const updateOptions = useCallback(async (options: Record<string, unknown>): Promise<boolean> => {
    if (!site) return false;
    setBusy("options");
    setError(null);
    try {
      await updateOptionsInRepo(gh(), site, options);
      await loadState(site);
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      setBusy("");
    }
  }, [site, gh, loadState, fail]);

  const publishNow = useCallback(async () => {
    if (!site || pending.length === 0) return;
    setBusy("publish");
    setError(null);
    setProgress({ stage: "queued", run: null });
    try {
      const submitted = pending;
      const result = await publish(gh(), site, submitted);
      const submittedMap = new Map(submitted.map((item) => [item.path, item.content]));
      setPending((prev) => {
        const remaining = prev.filter(
          (item) => !submittedMap.has(item.path) || submittedMap.get(item.path) !== item.content,
        );
        writePending(site.owner, site.repo, remaining);
        return remaining;
      });
      if (!result) {
        setProgress(null);
        return;
      }

      const deadline = Date.now() + 60_000;
      let run: RunInfo | null = null;
      while (!run && Date.now() < deadline) {
        run = await getRunForCommit(gh(), site.owner, site.repo, result.commitSha);
        if (!run) await sleep(1500);
      }
      if (!run) throw new Error("提交成功，但没等到构建开始。");

      while (run.status !== "completed") {
        const jobs = await getRunJobs(gh(), site.owner, site.repo, run.id);
        setProgress({ stage: runStage(run, jobs), run });
        await sleep(2500);
        run = await getRun(gh(), site.owner, site.repo, run.id);
      }
      const jobs = await getRunJobs(gh(), site.owner, site.repo, run.id);
      setProgress({ stage: runStage(run, jobs), run });
      await loadState(site);
      setTimeout(() => setProgress((current) => (current?.stage === "done" ? null : current)), 6000);
    } catch (e) {
      fail(e);
      setProgress(null);
    } finally {
      setBusy("");
    }
  }, [site, pending, gh, loadState, fail]);

  const runJobs = useCallback(
    async (runId: number): Promise<RunJobInfo[] | null> => {
      if (!site) return null;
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
      if (!site) return null;
      try {
        const next = await getRun(gh(), site.owner, site.repo, runId);
        setState((prev) => (prev ? { ...prev, lastRun: next } : prev));
        return next;
      } catch {
        return null;
      }
    },
    [site, gh],
  );

  const [history, setHistory] = useState<PublishEntry[]>([]);

  const loadHistory = useCallback(async () => {
    if (!site) return;
    try {
      setHistory(await listPublishes(gh(), site, 20));
    } catch (e) {
      fail(e);
    }
  }, [site, gh, fail]);

  const rollbackPlan = useCallback(
    async (sha: string): Promise<{ plan?: RollbackPlan; error?: string }> => {
      if (!site) return { error: "no site" };
      try {
        return { plan: await planRollbackInRepo(gh(), site, sha) };
      } catch (e) {
        return { error: e instanceof Error ? e.message : String(e) };
      }
    },
    [site, gh],
  );

  const rollbackBusyRef = useRef(false);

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
      if (!site) return { ok: false, error: "no site" };
      if (rollbackBusyRef.current) return { ok: false, error: "rollback already in progress" };
      rollbackBusyRef.current = true;
      setBusy("rollback");
      setError(null);
      setProgress({ stage: "queued", run: null });
      try {
        let result: Awaited<ReturnType<typeof rollbackTo>>;
        try {
          result = await rollbackTo(gh(), site, sha, expectedBaseSha ? { expectedBaseSha } : undefined);
        } catch (e) {
          setProgress(null);
          return { ok: false, error: e instanceof Error ? e.message : String(e) };
        }

        // 提交已成功写进仓库：立即清空过期的本地待发布草稿，且之后的轮询或刷新失败绝不能吞掉 previousSha
        clearPending(site.owner, site.repo);
        setPending([]);
        let finalStage: RunStage | undefined;
        let warning: string | undefined;
        try {
          let run: RunInfo | null = null;
          const findDeadline = Date.now() + 60_000;
          while (!run && Date.now() < findDeadline) {
            run = await getRunForCommit(gh(), site.owner, site.repo, result.commitSha).catch(() => null);
            if (!run) await sleep(1500);
          }
          if (run) {
            let activeRun: RunInfo = run;
            let pollFailures = 0;
            const pollDeadline = Date.now() + 300_000;
            while (activeRun.status !== "completed" && Date.now() < pollDeadline) {
              const jobs = await getRunJobs(gh(), site.owner, site.repo, activeRun.id).catch(() => []);
              finalStage = runStage(activeRun, jobs);
              setProgress({ stage: finalStage, run: activeRun });
              await sleep(2500);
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
            const jobs = await getRunJobs(gh(), site.owner, site.repo, activeRun.id).catch(() => []);
            finalStage = runStage(activeRun, jobs);
            setProgress({ stage: finalStage, run: activeRun });
            if (activeRun.status !== "completed") {
              warning = warning ?? "poll_timeout";
            }
          } else {
            warning = "no_run";
          }
        } catch {
          warning = "poll_error";
        }

        await loadState(site).catch(() => {
          warning = warning ?? "reload_error";
        });
        await loadHistory().catch(() => {});
        if (finalStage === "done") {
          setTimeout(() => setProgress((current) => (current?.stage === "done" ? null : current)), 6000);
        } else if (finalStage !== "failed") {
          // 避免 no_run / poll_error / 超时 / cancelled 时底部进度条永久卡住
          setProgress(null);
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
    [site, gh, loadState, loadHistory],
  );

  const reported = useRef(new Map<string, string>());

  const createIssue = useCallback(
    async (title: string, body: string, key: string): Promise<IssueResult> => {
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
    [gh],
  );

  return {
    phase,
    user,
    site,
    state,
    setup,
    themes,
    ensureThemes,
    pending,
    busy,
    error,
    progress,
    refresh,
    login,
    logout,
    create,
    connect,
    checkRepo,
    listSites,
    openSite,
    startSetup,
    cancelSetup,
    saveProfile,
    savePost,
    deletePost,
    saveProject,
    deleteProject,
    switchTheme,
    uploadImage,
    updateOptions,
    publishNow,
    clearError: () => setError(null),
    runJobs,
    refreshRun,
    history,
    loadHistory,
    rollbackPlan,
    rollback,
    createIssue,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
