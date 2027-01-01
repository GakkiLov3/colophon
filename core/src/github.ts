import { CoreError } from "./errors";

export interface GitHubOptions {
  token: string;
  baseUrl?: string;
  userAgent?: string;
  fetchImpl?: typeof fetch;
  /** 单次 API 请求超时时间（毫秒），默认 30 秒；超时统一映射为受控 network 错误。 */
  timeoutMs?: number;
  /** 幂等 GET/HEAD 在 429/5xx 时的最大重试次数（默认 2，设为 0 可关闭）。 */
  maxRetries?: number;
  /** 退避基础间隔（毫秒），默认 300；只为测试加速而暴露。 */
  retryBaseMs?: number;
}

/** 仓库路径按段编码，保留 `/` 作为路径分隔符。 */
export function encodeRepoPath(path: string): string {
  return path.split("/").map((segment) => encodeURIComponent(segment)).join("/");
}

/** Git ref（分支名可含 `/`）按段编码，`#`、`?`、空格不会截断 URL。 */
export function encodeRefPath(ref: string): string {
  return encodeRepoPath(ref);
}

export function repoApiPath(owner: string, repo: string): string {
  return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
}

export interface GitHubUser {
  login: string;
  name: string | null;
  avatar_url: string;
}

export const CORE_VERSION = "1.0.3";

export class GitHub {
  readonly token: string;
  readonly baseUrl: string;
  private readonly userAgent: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseMs: number;

  constructor(options: GitHubOptions) {
    this.token = options.token;
    this.baseUrl = (options.baseUrl ?? "https://api.github.com").replace(/\/+$/, "");
    this.userAgent = options.userAgent ?? `Colophon/${CORE_VERSION}`;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = Math.max(0, options.maxRetries ?? 2);
    this.retryBaseMs = Math.max(0, options.retryBaseMs ?? 300);
    // 浏览器的 window.fetch 必须以 window 为 this 调用，否则 Illegal invocation。
    // Node 的 fetch 不挑，但 bind 一下两边都安全。
    this.fetchImpl = (options.fetchImpl ?? fetch).bind(globalThis);
  }

  async user(): Promise<GitHubUser> {
    return this.request<GitHubUser>("GET", "/user");
  }

  /** GraphQL：一次拿一整棵内容树，替代 N 次 REST 读文件 */
  async graphql<T>(
    query: string,
    variables: Record<string, unknown>,
    requestOptions?: { signal?: AbortSignal },
  ): Promise<T> {
    const data = await this.request<{
      data?: T;
      errors?: { type?: string; message?: string }[];
    } | null>("POST", "/graphql", {
      query,
      variables,
    }, requestOptions);
    if (!data || typeof data !== "object") {
      throw new CoreError("unknown", "GraphQL 没有返回合法数据。");
    }
    if (Array.isArray(data.errors) && data.errors.length > 0) {
      const rateLimited = data.errors.some(
        (err) =>
          err?.type === "RATE_LIMITED" ||
          (typeof err?.message === "string" && /rate limit|secondary rate limit|abuse/i.test(err.message)),
      );
      if (rateLimited) throw new CoreError("rate_limited", undefined, { details: data.errors });
      const forbidden = data.errors.some((err) => err?.type === "FORBIDDEN");
      if (forbidden) throw new CoreError("forbidden", undefined, { details: data.errors });
      throw new CoreError("unknown", "GraphQL 查询失败，请稍后重试。");
    }
    if (!data.data) throw new CoreError("unknown", "GraphQL 没有返回数据");
    return data.data;
  }

  async request<T>(
    method: string,
    path: string,
    body?: unknown,
    requestOptions?: { signal?: AbortSignal },
  ): Promise<T> {
    let url: string;
    if (path.startsWith("/") && !path.startsWith("//")) {
      url = `${this.baseUrl}${path}`;
    } else if (/^https?:\/\//i.test(path)) {
      let targetOrigin = "";
      let baseOrigin = "";
      try {
        targetOrigin = new URL(path).origin;
        baseOrigin = new URL(this.baseUrl).origin;
      } catch {
        throw new CoreError("invalid_input", "GitHub API 地址不合法。");
      }
      if (targetOrigin !== baseOrigin) {
        throw new CoreError("invalid_input", "GitHub API 请求只能发往已配置的 API 源。");
      }
      url = path;
    } else {
      throw new CoreError("invalid_input", "GitHub API 路径必须以 / 开头。");
    }
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": this.userAgent,
    };
    if (body !== undefined) headers["Content-Type"] = "application/json";

    const methodUpper = method.toUpperCase();
    const idempotent = methodUpper === "GET" || methodUpper === "HEAD";
    const maxAttempts = idempotent ? this.maxRetries + 1 : 1;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const externalSignal = requestOptions?.signal;
      if (externalSignal?.aborted) {
        throw new CoreError("network", "请求已取消。");
      }
      // no-store：GitHub 的 API 响应会带 cache-control，浏览器会缓存 GET，
      // 导致发布后轮询构建时一直看到发布前的旧列表。
      const controller = new AbortController();
      const onExternalAbort = () => controller.abort();
      externalSignal?.addEventListener("abort", onExternalAbort, { once: true });
      const timer = globalThis.setTimeout(() => controller.abort(), this.timeoutMs);
      const init: RequestInit = { method, headers, cache: "no-store", signal: controller.signal };
      if (body !== undefined) init.body = JSON.stringify(body);

      let response: Response;
      let text: string;
      try {
        response = await this.fetchImpl(url, init);
        if (response.status === 204) return undefined as T;
        text = await response.text();
      } catch (error) {
        throw new CoreError("network", externalSignal?.aborted ? "请求已取消。" : undefined, { details: error });
      } finally {
        globalThis.clearTimeout(timer);
        externalSignal?.removeEventListener("abort", onExternalAbort);
      }

      const retryableStatus = response.status === 429 || (response.status >= 500 && response.status <= 599);
      if (idempotent && retryableStatus && attempt < maxAttempts - 1) {
        const delay = retryDelayMs(response.headers, attempt, this.retryBaseMs);
        if (delay !== null) {
          await sleep(delay);
          continue;
        }
      }

      let data: unknown = undefined;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
      }

      if (!response.ok) {
        let message = `GitHub ${response.status}`;
        if (data && typeof data === "object" && "message" in data) {
          const raw = (data as { message?: unknown }).message;
          if (typeof raw === "string" && raw !== "") message = raw;
        }
        throw mapError(response, message, data);
      }

      if (text !== "" && (typeof data === "string" || data === undefined)) {
        throw new CoreError("unknown", "GitHub 返回了无法解析的响应，请稍后重试。", {
          status: response.status,
        });
      }
      return data as T;
    }
    throw new CoreError("network");
  }
}

function retryDelayMs(headers: Headers, attempt: number, baseMs: number): number | null {
  const retryAfter = headers.get("retry-after");
  if (retryAfter !== null) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) {
      const ms = seconds * 1000;
      // 长时间限流不在请求里干等，直接把受控错误交给调用方。
      return ms > 5_000 ? null : ms;
    }
    const at = Date.parse(retryAfter);
    if (!Number.isNaN(at)) {
      const ms = Math.max(0, at - Date.now());
      return ms > 5_000 ? null : ms;
    }
  }
  const remaining = headers.get("x-ratelimit-remaining");
  const reset = headers.get("x-ratelimit-reset");
  if (remaining === "0" && reset !== null) {
    const seconds = Number(reset);
    if (Number.isFinite(seconds)) {
      const ms = Math.max(0, seconds * 1000 - Date.now());
      return ms > 5_000 ? null : ms;
    }
  }
  if (headers.get("x-ratelimit-remaining") === "0") return null;
  return baseMs * 2 ** attempt;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mapError(response: Response, message: string, data: unknown): CoreError {
  const remaining = response.headers.get("x-ratelimit-remaining");
  const lowerMessage = message.toLowerCase();
  const retryAfter = response.headers.get("retry-after");
  const secondaryLimit =
    response.status === 429 ||
    retryAfter !== null ||
    /secondary rate limit|abuse detection|rate limit exceeded/.test(lowerMessage);
  if ((response.status === 403 && remaining === "0") || (secondaryLimit && (response.status === 403 || response.status === 429))) {
    return new CoreError("rate_limited", undefined, { status: response.status, details: data });
  }
  if (response.status === 403 && /repository (?:was|is) archived/.test(lowerMessage)) {
    return new CoreError("repo_archived", "该仓库已归档，请先在 GitHub 取消归档。", { status: 403, details: data });
  }
  switch (response.status) {
    case 401:
      return new CoreError("unauthorized", undefined, { status: 401, details: data });
    case 403:
      return new CoreError("forbidden", undefined, { status: 403, details: data });
    case 404:
      return new CoreError("not_found", undefined, { status: 404, details: data });
    default:
      return new CoreError("unknown", `GitHub 请求失败（HTTP ${response.status}）。`, {
        status: response.status,
        details: data,
      });
  }
}

/** 浏览器和 Node 都能跑的 base64 编解码 */
export function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function fromBase64(data: string): string {
  try {
    const clean = data.replace(/\s+/g, "");
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    throw new CoreError("unknown", "GitHub 返回的 base64 内容无法解码。");
  }
}
