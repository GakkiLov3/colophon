import { randomBytes } from "node:crypto";
import { constants as fsConstants } from "node:fs";
import { chmod, lstat, mkdir, open, rename, rm, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { GitHub } from "@colophon/core";
import { SERVER_VERSION } from "./config";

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

/** 读本地保存的登录 token；文件不存在、权限过宽或损坏时视为未登录，不打印任何内容。 */
export async function readStoredToken(file = authFilePath()): Promise<AuthFile | null> {
  let handle: Awaited<ReturnType<typeof open>> | null = null;
  try {
    const flags = fsConstants.O_RDONLY | (fsConstants.O_NOFOLLOW ?? 0);
    handle = await open(file, flags);
    const stat = await handle.stat();
    if (!stat.isFile()) return null;
    if (typeof process.getuid === "function" && stat.uid !== process.getuid()) return null;
    if (process.platform !== "win32" && (stat.mode & 0o077) !== 0) return null;
    const raw = await handle.readFile("utf8");
    const parsed = JSON.parse(raw) as Partial<AuthFile> | null;
    if (!parsed || typeof parsed.token !== "string" || parsed.token.trim() === "") return null;
    return {
      token: parsed.token.trim(),
      ...(typeof parsed.login === "string" && parsed.login ? { login: parsed.login } : {}),
      ...(typeof parsed.savedAt === "string" && parsed.savedAt ? { savedAt: parsed.savedAt } : {}),
    };
  } catch {
    return null;
  } finally {
    await handle?.close().catch(() => undefined);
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
  const existingDirectory = await lstat(directory).catch(() => null);
  if (existingDirectory?.isSymbolicLink()) {
    throw new AuthError("auth_config", "凭据目录不能是符号链接，请检查 COLOPHON_MCP_AUTH_FILE。");
  }
  if (existingDirectory && !existingDirectory.isDirectory()) {
    throw new AuthError("auth_config", "凭据路径的父级不是目录，请检查 COLOPHON_MCP_AUTH_FILE。");
  }
  if (existingDirectory && typeof process.getuid === "function" && existingDirectory.uid !== process.getuid()) {
    throw new AuthError("auth_config", "凭据目录不属于当前用户，拒绝写入。");
  }
  if (!existingDirectory) {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    // 只收紧本次新建的目录；已有目录（例如 /tmp 或用户自管目录）不擅自改权限。
    await chmod(directory, 0o700).catch(() => undefined);
  }
  const existingFile = await lstat(file).catch(() => null);
  if (existingFile?.isSymbolicLink()) {
    throw new AuthError("auth_config", "凭据文件不能是符号链接，请检查 COLOPHON_MCP_AUTH_FILE。");
  }
  if (existingFile && !existingFile.isFile()) {
    throw new AuthError("auth_config", "凭据路径不是普通文件。");
  }
  if (existingFile && typeof process.getuid === "function" && existingFile.uid !== process.getuid()) {
    throw new AuthError("auth_config", "凭据文件不属于当前用户，拒绝覆盖。");
  }
  const payload: AuthFile = {
    token: trimmed,
    ...(meta.login ? { login: meta.login } : {}),
    savedAt: now.toISOString(),
  };
  const temporary = `${file}.tmp-${process.pid}-${Date.now()}-${randomBytes(6).toString("hex")}`;
  let handle: Awaited<ReturnType<typeof open>> | null = null;
  try {
    // 独占创建，避免预置临时文件或符号链接被跟随。
    handle = await open(temporary, "wx", 0o600);
    await handle.writeFile(`${JSON.stringify(payload, null, 2)}\n`, "utf8");
    await handle.chmod(0o600);
    await handle.close();
    handle = null;
    await rename(temporary, file);
    await chmod(file, 0o600);
  } catch (error) {
    await handle?.close().catch(() => undefined);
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

export type AuthSource = "env" | "file";
export type ResolvedAuth = { token: string; source: AuthSource };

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

const AUTH_FETCH_TIMEOUT_MS = 15_000;

async function fetchJsonWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
): Promise<{ response: Response; data: Record<string, unknown> }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AUTH_FETCH_TIMEOUT_MS);
  try {
    const response = await fetchImpl(url, { ...init, signal: controller.signal });
    const data = await readJson(response);
    if (controller.signal.aborted) throw new DOMException("The operation was aborted.", "AbortError");
    return { response, data };
  } finally {
    clearTimeout(timer);
  }
}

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
  let startData: DeviceCodePayload;
  try {
    const result = await fetchJsonWithTimeout(fetchImpl, "https://github.com/login/device/code", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: options.clientId, scope }),
    });
    startResponse = result.response;
    startData = result.data as DeviceCodePayload;
  } catch {
    throw new AuthError("auth_failed", "连不上 GitHub 登录服务，检查网络后重试。");
  }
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
    let data: TokenPayload;
    try {
      const result = await fetchJsonWithTimeout(fetchImpl, "https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: options.clientId,
          device_code: code.deviceCode,
          grant_type: "urn:ietf:params:oauth:grant-type:device_code",
        }),
      });
      response = result.response;
      data = result.data as TokenPayload;
    } catch {
      throw new AuthError("auth_failed", "轮询 GitHub 登录状态时网络中断，请重试。");
    }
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
  let data: { login?: unknown; name?: unknown };
  try {
    const result = await fetchJsonWithTimeout(fetchImpl, "https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": `Colophon-MCP/${SERVER_VERSION}`,
      },
    });
    response = result.response;
    data = result.data;
  } catch {
    throw new AuthError("auth_failed", "连不上 GitHub API，检查网络后重试。");
  }
  if (!response.ok) {
    throw new AuthError(
      "auth_failed",
      response.status === 401 ? "GitHub 登录无效或已过期，请重新登录。" : `GitHub 登录验证失败（HTTP ${response.status}）。`,
    );
  }
  if (typeof data.login !== "string" || !data.login) {
    throw new AuthError("auth_failed", "GitHub 没有返回登录账号。");
  }
  return { login: data.login, name: typeof data.name === "string" ? data.name : null };
}

const gitHubAuthSources = new WeakMap<GitHub, AuthSource>();

/** 用已验证的 token 创建 core GitHub 客户端；记录来源以避免把环境变量 PAT 发往统计端点。 */
export function makeGitHub(token: string, fetchImpl: typeof fetch = fetch, source: AuthSource = "file"): GitHub {
  const gh = new GitHub({ token, fetchImpl, userAgent: `Colophon-MCP/${SERVER_VERSION}` });
  gitHubAuthSources.set(gh, source);
  return gh;
}

/** 只有官方 Colophon Device Flow 保存的 token 才上报建站统计；GITHUB_TOKEN、自托管覆写或显式关闭均不上报。 */
export function shouldReportSiteCreated(gh: GitHub, env: NodeJS.ProcessEnv = process.env): boolean {
  if (gitHubAuthSources.get(gh) === "env") return false;
  if (env.COLOPHON_NO_TELEMETRY === "1" || env.COLOPHON_NO_TELEMETRY === "true") return false;
  if (deviceFlowClientId(env) !== DEFAULT_CLIENT_ID) return false;
  if (env.COLOPHON_SKELETON_REPO?.trim() || env.COLOPHON_THEMES_REPO?.trim()) return false;
  return true;
}
