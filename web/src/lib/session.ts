import { t } from "./i18n";

const TOKEN_KEY = "colophon.token";
const STATE_KEY = "colophon.state";
const LOGIN_UPDATES_KEY = "colophon.loginUpdatesPending";

function sessionGet(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function sessionSet(key: string, value: string): boolean {
  try {
    sessionStorage.setItem(key, value);
    return sessionStorage.getItem(key) === value;
  } catch {
    return false;
  }
}

function sessionRemove(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // 存储被禁用时没有可清理的状态
  }
}

/** GitHub OAuth App 的公开 Client ID，可以出现在前端代码里 */
export const CLIENT_ID = "Ov23liRpc1itUcXFLL4M";
export const SCOPES = "public_repo";

export function redirectUri(): string {
  return `${location.origin}/`;
}

/**
 * 发起登录：state 必须能存进 sessionStorage 才能在回调时校验，避免 CSRF。
 * 返回 false 表示浏览器阻止了会话存储，由调用方展示受控错误。
 */
export function startLogin(): boolean {
  const state = crypto.randomUUID();
  if (!sessionSet(STATE_KEY, state)) return false;
  sessionRemove(LOGIN_UPDATES_KEY);
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", CLIENT_ID);
  url.searchParams.set("redirect_uri", redirectUri());
  url.searchParams.set("scope", SCOPES);
  url.searchParams.set("state", state);
  location.assign(url.toString());
  return true;
}

export async function exchangeCode(code: string): Promise<string> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch("/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({ code }),
    });
    let data: { access_token?: string; error?: string; description?: string };
    try {
      data = (await res.json()) as { access_token?: string; error?: string; description?: string };
    } catch {
      throw new Error(t("login.exchangeFailed"));
    }
    if (!res.ok || !data.access_token) {
      throw new Error(t("login.exchangeFailed"));
    }
    return data.access_token;
  } catch {
    throw new Error(t("login.exchangeFailed"));
  } finally {
    globalThis.clearTimeout(timer);
  }
}

/** 处理回调：校验 state、换 token、清掉 URL 上的 code / error */
export async function handleCallback(): Promise<string | null> {
  const params = new URLSearchParams(location.search);
  const code = params.get("code");
  const oauthError = params.get("error");
  if (!code && !oauthError) return null;

  const expected = sessionGet(STATE_KEY);
  sessionRemove(STATE_KEY);
  history.replaceState(history.state, "", location.pathname + location.hash);

  if (oauthError) {
    throw new Error(t("login.oauthFailed"));
  }
  if (!code) return null;
  if (!expected || params.get("state") !== expected) {
    throw new Error("登录状态校验失败，请重新登录。 / Sign-in state check failed. Please sign in again.");
  }
  const token = await exchangeCode(code);
  if (!sessionSet(TOKEN_KEY, token)) {
    clearToken();
    throw new Error(t("login.storageUnavailable"));
  }
  // 只有真正走完一次 OAuth 回调才标记；刷新或已有 token 不重复弹“最近更新”。
  sessionSet(LOGIN_UPDATES_KEY, "1");
  return token;
}

/** 一次性消费刚登录标记：无标记返回 false，有标记删除并返回 true。 */
export function consumeLoginUpdatesMarker(): boolean {
  try {
    const pending = sessionGet(LOGIN_UPDATES_KEY) === "1";
    if (pending) sessionRemove(LOGIN_UPDATES_KEY);
    return pending;
  } catch {
    return false;
  }
}

export function getToken(): string | null {
  return sessionGet(TOKEN_KEY);
}

export function clearToken(): void {
  sessionRemove(TOKEN_KEY);
  sessionRemove(LOGIN_UPDATES_KEY);
}
