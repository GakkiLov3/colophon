import { GitHub } from "../src/github";
import type { Site } from "../src/types";

export interface Call {
  method: string;
  path: string;
  body: unknown;
}

export interface StubResponse {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}

export type StubHandler = (call: Call) => StubResponse | Promise<StubResponse>;

export function stubFetch(handler: StubHandler): { fetchImpl: typeof fetch; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const call = { method, path: url.pathname + url.search, body };
    calls.push(call);
    const response = await handler(call);
    return new Response(response.body === undefined ? null : JSON.stringify(response.body), {
      status: response.status ?? 200,
      headers: { "content-type": "application/json", ...(response.headers ?? {}) },
    });
  }) as typeof fetch;
  return { fetchImpl, calls };
}

export function makeGitHub(handler: StubHandler): { gh: GitHub; calls: Call[] } {
  const { fetchImpl, calls } = stubFetch(handler);
  return { gh: new GitHub({ token: "test", fetchImpl }), calls };
}

export const manifest = {
  name: "Fuwari",
  build: { packageManager: "pnpm" as const, node: "22", command: "pnpm build", output: "dist" },
  content: {
    posts: "src/content/posts",
    projects: "src/content/projects",
    profile: "src/data/profile.json",
  },
  postFields: ["title", "published", "description", "tags", "cover"],
};

export const site: Site = {
  owner: "student",
  repo: "student.github.io",
  manifest,
  branch: "main",
  url: "https://student.github.io/",
  isUserSite: true,
};
