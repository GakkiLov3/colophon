import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { reportSiteCreated, SITE_CREATED_ENDPOINT } from "../src/visit-stats";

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

  it("wires the reporter into create_site success and the server default", () => {
    const session = readFileSync(new URL("../src/session.ts", import.meta.url), "utf8");
    expect(session).toMatch(/const site = await createSite\(gh,[\s\S]*?this\.reportSiteCreated\?\.\(gh\.token\);[\s\S]*?return \{/);
    const server = readFileSync(new URL("../src/server.ts", import.meta.url), "utf8");
    expect(server).toContain("options.reportSiteCreated ?? reportSiteCreated");
    expect(server).toContain("new AgentSession({ reportSiteCreated:");
  });
});
