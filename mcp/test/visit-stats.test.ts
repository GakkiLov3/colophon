import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { makeGitHub, shouldReportSiteCreated } from "../src/auth";
import { AgentSession } from "../src/session";
import { reportSiteCreated, SITE_CREATED_ENDPOINT } from "../src/visit-stats";

const testConfig = {
  skeleton: { owner: "GakkiLov3", repo: "colophon-template" },
  themes: { owner: "GakkiLov3", repo: "colophon-themes" },
};

function fakeSite() {
  return {
    owner: "alice",
    repo: "test-site",
    branch: "main",
    url: "https://alice.github.io/test-site/",
    manifest: { id: "fuwari", name: "Fuwari", routes: [], languages: [], options: [] },
  } as unknown as Awaited<ReturnType<typeof import("@colophon/core").createSite>>;
}

describe("MCP site-created stats reporting", () => {
  it("sends one fire-and-forget report with only the token and mcp source", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const mockFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init });
      return new Response(null, { status: 204 });
    }) as typeof fetch;
    reportSiteCreated("token-123", mockFetch);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(SITE_CREATED_ENDPOINT);
    expect(calls[0]?.init?.method).toBe("POST");
    expect(calls[0]?.init?.cache).toBe("no-store");
    expect(calls[0]?.init?.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual({ token: "token-123", source: "mcp" });
  });

  it("does nothing without a token, swallows network failures, and aborts after 3s", async () => {
    let calls = 0;
    reportSiteCreated("", (async () => {
      calls += 1;
      return new Response(null, { status: 204 });
    }) as typeof fetch);
    expect(calls).toBe(0);
    reportSiteCreated("token", (async () => {
      throw new Error("offline");
    }) as typeof fetch);
    await new Promise((resolve) => setTimeout(resolve, 5));

    vi.useFakeTimers();
    try {
      let aborted = false;
      const hangingFetch = ((_: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener("abort", () => {
            aborted = true;
            reject(new DOMException("aborted", "AbortError"));
          });
        })) as typeof fetch;
      reportSiteCreated("token-timeout", hangingFetch);
      await vi.advanceTimersByTimeAsync(3_000);
      expect(aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports once after a successful createSite, never on failure, and ignores GITHUB_TOKEN env credentials", async () => {
    const reporter = vi.fn();
    const createSiteImpl = vi.fn(async () => fakeSite());
    const fileGh = makeGitHub("file-token");
    const session = new AgentSession({ reportSiteCreated: reporter, createSiteImpl: createSiteImpl as never });
    const result = await session.createSite(fileGh, testConfig, { theme: "fuwari", repo: "test-site" });
    expect(result.site).toMatchObject({ id: "alice/test-site", repo: "test-site", theme: { id: "fuwari", name: "Fuwari" } });
    expect(createSiteImpl).toHaveBeenCalledTimes(1);
    expect(reporter).toHaveBeenCalledTimes(1);
    expect(reporter).toHaveBeenCalledWith("file-token");

    const failedReporter = vi.fn();
    const failingSession = new AgentSession({
      reportSiteCreated: failedReporter,
      createSiteImpl: (async () => {
        throw new Error("boom");
      }) as never,
    });
    await expect(failingSession.createSite(fileGh, testConfig, { theme: "fuwari", repo: "test-site" })).rejects.toThrow("boom");
    expect(failedReporter).not.toHaveBeenCalled();

    const envReporter = vi.fn();
    const envGh = makeGitHub("env-pat-token", fetch, "env");
    expect(shouldReportSiteCreated(envGh)).toBe(false);
    expect(shouldReportSiteCreated(fileGh)).toBe(true);
    const envSession = new AgentSession({ reportSiteCreated: envReporter, createSiteImpl: createSiteImpl as never });
    await envSession.createSite(envGh, testConfig, { theme: "fuwari", repo: "test-site" });
    expect(envReporter).not.toHaveBeenCalled();

    // A throwing reporter never changes create_site success.
    const throwingSession = new AgentSession({
      reportSiteCreated: () => {
        throw new Error("stats failed");
      },
      createSiteImpl: createSiteImpl as never,
    });
    await expect(throwingSession.createSite(fileGh, testConfig, { theme: "fuwari", repo: "test-site" })).resolves.toMatchObject({
      site: { repo: "test-site" },
    });
  });

  it("wires the reporter into create_site success and the server default", () => {
    const session = readFileSync(new URL("../src/session.ts", import.meta.url), "utf8");
    expect(session).toMatch(/const site = await this\.createSiteImpl\(gh,[\s\S]*?shouldReportSiteCreated\(gh\)[\s\S]*?this\.reportSiteCreated\(gh\.token\);[\s\S]*?return \{/);
    const server = readFileSync(new URL("../src/server.ts", import.meta.url), "utf8");
    expect(server).toContain("options.reportSiteCreated ?? reportSiteCreated");
    expect(server).toContain("new AgentSession({ reportSiteCreated:");
    expect(server).toContain("makeGitHub(auth.token, fetch, auth.source)");
  });
});
