import { chmod, mkdir, readFile, rename, rm, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { GitHub } from "@colophon/core";

/** GitHub OAuth App 的公开 Client ID；Device Flow 不需要 client secret。 */
export const DEFAULT_CLIENT_ID = "Ov23liRpc1itUcXFLL4M";
export const DEVICE_FLOW_SCOPE = "public_repo";

export type AuthErrorCode = "auth_required" | "auth_failed" | "auth_config";

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = "AuthError";
    this.code = code;
  }
}

export interface AuthFile {
  token: string;
  login?: string;
  savedAt?: string;
}

export function authFilePath(env: NodeJS.ProcessEnv = process.env): string {
  if (env.COLOPHON_MCP_AUTH_FILE?.trim()) return env.COLOPHON_MCP_AUTH_FILE.trim();
  const configRoot = env.XDG_CONFIG_HOME?.trim() || join(homedir(), ".config");
  return join(configRoot, "colophon-mcp", "auth.json");
}

export function deviceFlowClientId(env: NodeJS.ProcessEnv = process.env): string {
  return env.COLOPHON_CLIENT_ID?.trim() || DEFAULT_CLIENT_ID;
}

/** 读本地保存的登录 token；文件不存在或损坏时视为未登录，不打印任何内容。 */
export async function readStoredToken(file = authFilePath()): Promise<AuthFile | null> {
  try {
    const raw = await readFile(file, "utf8");
    const parsed = JSON.parse(raw) as Partial<AuthFile> | null;
    if (!parsed || typeof parsed.token !== "string" || parsed.token.trim() === "") return null;
    return {
      token: parsed.token.trim(),
      ...(typeof parsed.login === "string" && parsed.login ? { login: parsed.login } : {}),
      ...(typeof parsed.savedAt === "string" && parsed.savedAt ? { savedAt: parsed.savedAt } : {}),
    };
  } catch {
    return null;
  }
}

export async function writeStoredToken(
  token: string,
  meta: { login?: string } = {},
  file = authFilePath(),
  now: Date = new Date(),
): Promise<void> {
  const trimmed = token.trim();
  if (!trimmed) throw new AuthError("auth_failed", "拿到的 GitHub token 是空的。");
  const directory = dirname(file);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  // mkdir 对已存在的目录不会收紧权限；确保凭据目录仅当前用户可读写。
  await chmod(directory, 0o700).catch(() => undefined);
  const payload: AuthFile = {
    token: trimmed,
    ...(meta.login ? { login: meta.login } : {}),
    savedAt: now.toISOString(),
  };
  const temporary = `${file}.tmp-${process.pid}-${Date.now()}`;
  try {
    await writeFile(temporary, `${JSON.stringify(payload, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
    await chmod(temporary, 0o600);
    await rename(temporary, file);
    await chmod(file, 0o600);
  } catch (error) {
    await rm(temporary, { force: true }).catch(() => undefined);
    throw error;
  }
}

export async function removeStoredToken(file = authFilePath()): Promise<boolean> {
  try {
    await unlink(file);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

export type ResolvedAuth = { token: string; source: "env" | "file" };

/** GITHUB_TOKEN 优先（逃生舱 / CI），否则读 Colophon MCP 本地登录文件。 */
export async function resolveAuth(
  env: NodeJS.ProcessEnv = process.env,
  file = authFilePath(env),
): Promise<ResolvedAuth | null> {
  const envToken = env.GITHUB_TOKEN?.trim();
  if (envToken) return { token: envToken, source: "env" };
  const stored = await readStoredToken(file);
  return stored ? { token: stored.token, source: "file" } : null;
}

export interface DeviceCode {
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  expiresIn: number;
  interval: number;
}

interface DeviceCodePayload {
  device_code?: unknown;
  user_code?: unknown;
  verification_uri?: unknown;
  expires_in?: unknown;
  interval?: unknown;
  error?: unknown;
  error_description?: unknown;
}

interface TokenPayload {
  access_token?: unknown;
  token_type?: unknown;
  scope?: unknown;
  error?: unknown;
  error_description?: unknown;
}

function positiveNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  try {
    const parsed = (await response.json()) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export interface DeviceFlowOptions {
  clientId: string;
  scope?: string;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  onCode?: (code: { userCode: string; verificationUri: string; expiresIn: number }) => void;
}

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** GitHub Device Flow：请求一次性 user code 并轮询直到用户授权或超时。 */
export async function deviceFlowLogin(options: DeviceFlowOptions): Promise<{
  accessToken: string;
  scope: string;
  tokenType: string;
}> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleep = options.sleep ?? realSleep;
  const now = options.now ?? Date.now;
  const scope = options.scope ?? DEVICE_FLOW_SCOPE;

  let startResponse: Response;
  try {
    startResponse = await fetchImpl("https://github.com/login/device/code", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: options.clientId, scope }),
    });
  } catch {
    throw new AuthError("auth_failed", "连不上 GitHub 登录服务，检查网络后重试。");
  }
  const startData = (await readJson(startResponse)) as DeviceCodePayload;
  if (!startResponse.ok) {
    const detail =
      typeof startData.error_description === "string"
        ? startData.error_description
        : typeof startData.error === "string"
          ? startData.error
          : `GitHub 返回 ${startResponse.status}`;
    throw new AuthError("auth_config", `无法发起 GitHub Device Flow：${detail}`);
  }
  if (
    typeof startData.device_code !== "string" ||
    typeof startData.user_code !== "string" ||
    typeof startData.verification_uri !== "string" ||
    !startData.device_code ||
    !startData.user_code ||
    !startData.verification_uri
  ) {
    throw new AuthError("auth_failed", "GitHub 没有返回完整的 Device Flow 登录码。");
  }
  const code: DeviceCode = {
    deviceCode: startData.device_code,
    userCode: startData.user_code,
    verificationUri: startData.verification_uri,
    expiresIn: positiveNumber(startData.expires_in, 900),
    interval: positiveNumber(startData.interval, 5),
  };
  options.onCode?.({
    userCode: code.userCode,
    verificationUri: code.verificationUri,
    expiresIn: code.expiresIn,
  });

  const deadline = now() + code.expiresIn * 1000;
  let waitSeconds = code.interval;
  while (now() < deadline) {
    await sleep(waitSeconds * 1000);
    let response: Response;
    try {
      response = await fetchImpl("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: options.clientId,
          device_code: code.deviceCode,
          grant_type: "urn:ietf:params:oauth:grant-type:device_code",
        }),
      });
    } catch {
      throw new AuthError("auth_failed", "轮询 GitHub 登录状态时网络中断，请重试。");
    }
    const data = (await readJson(response)) as TokenPayload;
    if (typeof data.access_token === "string" && data.access_token) {
      return {
        accessToken: data.access_token,
        scope: typeof data.scope === "string" ? data.scope : "",
        tokenType: typeof data.token_type === "string" ? data.token_type : "bearer",
      };
    }
    const error = typeof data.error === "string" ? data.error : "";
    if (error === "authorization_pending") continue;
    if (error === "slow_down") {
      waitSeconds += 5;
      continue;
    }
    if (error === "expired_token") {
      throw new AuthError("auth_failed", "GitHub 登录码已过期，请重新运行 login。");
    }
    if (error === "access_denied") {
      throw new AuthError("auth_failed", "你取消了 GitHub 授权。");
    }
    if (!response.ok) {
      throw new AuthError("auth_config", `GitHub 登录失败（HTTP ${response.status}）。`);
    }
    const detail =
      typeof data.error_description === "string" && data.error_description
        ? data.error_description
        : error || "GitHub 没有返回 access token。";
    throw new AuthError("auth_config", `GitHub Device Flow 未启用或配置有误：${detail}`);
  }
  throw new AuthError("auth_failed", "GitHub 登录码已过期，请重新运行 login。");
}

/** 用 GitHub API 确认 token 有效，并返回登录名；不打印 token。 */
export async function verifyGitHubToken(
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ login: string; name: string | null }> {
  let response: Response;
  try {
    response = await fetchImpl("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "Colophon-MCP/0.5",
      },
    });
  } catch {
    throw new AuthError("auth_failed", "连不上 GitHub API，检查网络后重试。");
  }
  if (!response.ok) {
    throw new AuthError(
      "auth_failed",
      response.status === 401 ? "GitHub 登录无效或已过期，请重新登录。" : `GitHub 登录验证失败（HTTP ${response.status}）。`,
    );
  }
  const data = (await readJson(response)) as { login?: unknown; name?: unknown };
  if (typeof data.login !== "string" || !data.login) {
    throw new AuthError("auth_failed", "GitHub 没有返回登录账号。");
  }
  return { login: data.login, name: typeof data.name === "string" ? data.name : null };
}

/** 用已验证的 token 创建 core GitHub 客户端。 */
export function makeGitHub(token: string, fetchImpl: typeof fetch = fetch): GitHub {
  return new GitHub({ token, fetchImpl, userAgent: "Colophon-MCP/0.5" });
}
