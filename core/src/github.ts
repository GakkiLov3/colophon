import { CoreError } from "./errors";

export interface GitHubOptions {
  token: string;
  baseUrl?: string;
  userAgent?: string;
  fetchImpl?: typeof fetch;
}

export interface GitHubUser {
  login: string;
  name: string | null;
  avatar_url: string;
}

export class GitHub {
  readonly token: string;
  readonly baseUrl: string;
  private readonly userAgent: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: GitHubOptions) {
    this.token = options.token;
    this.baseUrl = (options.baseUrl ?? "https://api.github.com").replace(/\/+$/, "");
    this.userAgent = options.userAgent ?? "Colophon/0.1";
    // 浏览器的 window.fetch 必须以 window 为 this 调用，否则 Illegal invocation。
    // Node 的 fetch 不挑，但 bind 一下两边都安全。
    this.fetchImpl = (options.fetchImpl ?? fetch).bind(globalThis);
  }

  async user(): Promise<GitHubUser> {
    return this.request<GitHubUser>("GET", "/user");
  }

  /** GraphQL：一次拿一整棵内容树，替代 N 次 REST 读文件 */
  async graphql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
    const data = await this.request<{ data?: T; errors?: { message: string }[] }>("POST", "/graphql", {
      query,
      variables,
    });
    if (data.errors?.length) {
      throw new CoreError("unknown", data.errors[0]?.message ?? "GraphQL 查询失败", { details: data.errors });
    }
    if (!data.data) throw new CoreError("unknown", "GraphQL 没有返回数据");
    return data.data;
  }

  async request<T>(method: string, path: string, body?: unknown): Promise<T> {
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

    // no-store：GitHub 的 API 响应会带 cache-control，浏览器会缓存 GET，
    // 导致发布后轮询构建时一直看到发布前的旧列表。
    const init: RequestInit = { method, headers, cache: "no-store" };
    if (body !== undefined) init.body = JSON.stringify(body);

    let response: Response;
    try {
      response = await this.fetchImpl(url, init);
    } catch (error) {
      throw new CoreError("network", undefined, { details: error });
    }

    if (response.status === 204) return undefined as T;

    const text = await response.text();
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

    return data as T;
  }
}

function mapError(response: Response, message: string, data: unknown): CoreError {
  const remaining = response.headers.get("x-ratelimit-remaining");
  if (response.status === 403 && remaining === "0") {
    return new CoreError("rate_limited", undefined, { status: 403, details: data });
  }
  switch (response.status) {
    case 401:
      return new CoreError("unauthorized", undefined, { status: 401, details: data });
    case 403:
      return new CoreError("forbidden", message, { status: 403, details: data });
    case 404:
      return new CoreError("not_found", undefined, { status: 404, details: data });
    default:
      return new CoreError("unknown", message, { status: response.status, details: data });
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
  const clean = data.replace(/\s+/g, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
