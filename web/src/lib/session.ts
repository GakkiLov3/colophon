const TOKEN_KEY = "colophon.token";
const STATE_KEY = "colophon.state";
const LOGIN_UPDATES_KEY = "colophon.loginUpdatesPending";

/** GitHub OAuth App 的公开 Client ID，可以出现在前端代码里 */
export const CLIENT_ID = "Ov23liRpc1itUcXFLL4M";
export const SCOPES = "public_repo";

export function redirectUri(): string {
  return `${location.origin}/`;
}

export function startLogin(): void {
  const state = crypto.randomUUID();
  sessionStorage.setItem(STATE_KEY, state);
  sessionStorage.removeItem(LOGIN_UPDATES_KEY);
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", CLIENT_ID);
  url.searchParams.set("redirect_uri", redirectUri());
  url.searchParams.set("scope", SCOPES);
  url.searchParams.set("state", state);
  location.assign(url.toString());
}

export async function exchangeCode(code: string): Promise<string> {
  const res = await fetch("/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });
  const data = (await res.json()) as { access_token?: string; error?: string; description?: string };
  if (!res.ok || !data.access_token) {
    throw new Error(data.description || data.error || "token exchange failed");
  }
  return data.access_token;
}

/** 处理回调：校验 state、换 token、清掉 URL 上的 code */
export async function handleCallback(): Promise<string | null> {
  const params = new URLSearchParams(location.search);
  const code = params.get("code");
  if (!code) return null;

  const expected = sessionStorage.getItem(STATE_KEY);
  sessionStorage.removeItem(STATE_KEY);
  history.replaceState(history.state, "", location.pathname + location.hash);

  if (!expected || params.get("state") !== expected) {
    throw new Error("state mismatch");
  }
  const token = await exchangeCode(code);
  sessionStorage.setItem(TOKEN_KEY, token);
  // 只有真正走完一次 OAuth 回调才标记；刷新或已有 token 不重复弹“最近更新”。
  sessionStorage.setItem(LOGIN_UPDATES_KEY, "1");
  return token;
}

/** 一次性消费刚登录标记：无标记返回 false，有标记删除并返回 true。 */
export function consumeLoginUpdatesMarker(): boolean {
  try {
    const pending = sessionStorage.getItem(LOGIN_UPDATES_KEY) === "1";
    if (pending) sessionStorage.removeItem(LOGIN_UPDATES_KEY);
    return pending;
  } catch {
    return false;
  }
}

export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function clearToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(LOGIN_UPDATES_KEY);
}
