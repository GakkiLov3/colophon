import { isDesktopApp } from "./desktop";
import {
  detectDesktopBrowser,
  detectInstallMode,
  isStandaloneDisplay,
  type DesktopBrowser,
  type InstallMode,
} from "./pwa-policy";

export interface PwaSnapshot {
  installMode: InstallMode;
  updateReady: boolean;
}

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let snapshot: PwaSnapshot = { installMode: "hidden", updateReady: false };
const listeners = new Set<() => void>();
let deferredPrompt: InstallPromptEvent | null = null;
let browser: DesktopBrowser = "other";
let registration: ServiceWorkerRegistration | null = null;
let initialized = false;
let reloadingForUpdate = false;
let controllerStale = false;
let hadServiceWorkerController = false;
let lastUpdateCheck = 0;
let updateCheckInFlight = false;

function emit(patch: Partial<PwaSnapshot>): void {
  const next = { ...snapshot, ...patch };
  if (next.installMode === snapshot.installMode && next.updateReady === snapshot.updateReady) return;
  snapshot = next;
  for (const listener of [...listeners]) listener();
}

export function subscribePwa(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPwaSnapshot(): PwaSnapshot {
  return snapshot;
}

function standaloneNow(): boolean {
  if (typeof window === "undefined") return false;
  let displayStandalone = false;
  try {
    displayStandalone = window.matchMedia("(display-mode: standalone)").matches;
  } catch {
    // matchMedia missing: fall through to navigator.standalone if any.
  }
  const navigatorStandalone = (navigator as Navigator & { standalone?: unknown }).standalone;
  return isStandaloneDisplay(displayStandalone, navigatorStandalone);
}

function refreshInstallMode(): void {
  emit({
    installMode: detectInstallMode({
      browser,
      standalone: standaloneNow(),
      hasPrompt: deferredPrompt !== null,
    }),
  });
}

/** 必须在 React 挂载前调用，才能尽早接住 beforeinstallprompt。桌面壳内不注册 Service Worker。 */
export function initPwa(): void {
  if (initialized || typeof window === "undefined" || isDesktopApp()) return;
  initialized = true;
  browser = detectDesktopBrowser(navigator.userAgent || "", navigator.platform || "", navigator.maxTouchPoints || 0);

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
    refreshInstallMode();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    refreshInstallMode();
  });
  try {
    window.matchMedia("(display-mode: standalone)").addEventListener("change", refreshInstallMode);
  } catch {
    // Older browsers lack addEventListener on media query lists; mode is rechecked on install events.
  }
  refreshInstallMode();

  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;

  hadServiceWorkerController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker
    .register("/app/sw.js")
    .then((reg) => {
      registration = reg;
      wireRegistration(reg);
      scheduleUpdateCheck(true);
    })
    .catch(() => {
      // PWA unavailable: keep the normal browser workbench working.
    });

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloadingForUpdate) {
      reloadingForUpdate = false;
      window.location.reload();
      return;
    }
    if (!hadServiceWorkerController) {
      // 首次安装：clients.claim() 让页面从无控制器变为有控制器，不是新版本更新。
      hadServiceWorkerController = true;
      return;
    }
    // 另一个工作台窗口已确认更新并激活新 SW：本窗口的控制器已被替换，
    // 旧缓存已删除；提示刷新，不再依赖 waiting worker（它已经不存在了）。
    controllerStale = true;
    emit({ updateReady: true });
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") scheduleUpdateCheck(false);
  });
  window.addEventListener("online", () => scheduleUpdateCheck(true));
}

function wireRegistration(reg: ServiceWorkerRegistration): void {
  if (reg.waiting && navigator.serviceWorker.controller) emit({ updateReady: true });
  reg.addEventListener("updatefound", () => {
    const worker = reg.installing;
    if (!worker) return;
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed" && navigator.serviceWorker.controller) emit({ updateReady: true });
    });
  });
}

function scheduleUpdateCheck(force: boolean): void {
  if (!registration || updateCheckInFlight) return;
  const now = Date.now();
  if (!force && now - lastUpdateCheck < 30 * 60 * 1000) return;
  updateCheckInFlight = true;
  registration
    .update()
    .then(() => {
      // 只有成功完成检查才进入 30 分钟节流窗口；失败后允许 online / visibility 立即重试。
      lastUpdateCheck = Date.now();
      if (registration?.waiting && navigator.serviceWorker.controller) emit({ updateReady: true });
    })
    .catch(() => {
      // 离线或检查失败：保留旧时间戳（或 0），下次 online / visibility 立即重试。
    })
    .finally(() => {
      updateCheckInFlight = false;
    });
}

export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  const prompt = deferredPrompt;
  if (!prompt) return "unavailable";
  deferredPrompt = null;
  try {
    await prompt.prompt();
    const choice = await prompt.userChoice;
    refreshInstallMode();
    return choice.outcome === "accepted" ? "accepted" : "dismissed";
  } catch {
    refreshInstallMode();
    return "unavailable";
  }
}

/**
 * 渲染崩溃（常见于旧壳缓存了坏资源）时的恢复刷新：若有等待中的新 SW，先激活它再刷新，
 * 否则单纯 reload 仍会被旧 SW 接管而反复崩溃。
 */
export async function reloadAfterRenderFailure(): Promise<void> {
  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration("/app/");
      const waiting = reg?.waiting;
      if (waiting) {
        waiting.postMessage({ type: "SKIP_WAITING" });
        await new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            resolve();
          };
          navigator.serviceWorker.addEventListener("controllerchange", finish, { once: true });
          window.setTimeout(finish, 1500);
        });
      }
    } catch {
      // 拿不到注册信息时退回普通刷新。
    }
  }
  window.location.reload();
}

/** 用户确认更新后调用；不会自动 reload 或丢弃未保存表单。 */
export async function applyUpdate(): Promise<boolean> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return false;
  const reg = registration ?? (await navigator.serviceWorker.getRegistration("/app/"));
  if (reg?.waiting) {
    reloadingForUpdate = true;
    reg.waiting.postMessage({ type: "SKIP_WAITING" });
    window.setTimeout(() => {
      if (reloadingForUpdate) window.location.reload();
    }, 2000);
    return true;
  }
  if (controllerStale) {
    // 其他窗口已经激活新 SW；直接走未保存守卫确认后的刷新，不等待已不存在的 waiting worker。
    reloadingForUpdate = true;
    window.location.reload();
    return true;
  }
  emit({ updateReady: false });
  return false;
}
