import { chmod, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  authFilePath,
  deviceFlowClientId,
  deviceFlowLogin,
  readStoredToken,
  removeStoredToken,
  resolveAuth,
  verifyGitHubToken,
  writeStoredToken,
} from "../src/auth";
import { runCli } from "../src/cli";
import { SERVER_VERSION } from "../src/config";

const tempDirs: string[] = [];
async function tempFile(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "colophon-mcp-test-"));
  tempDirs.push(dir);
  return join(dir, "auth.json");
}

afterEach(async () => {
  for (const dir of tempDirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("auth token storage", () => {
  it("stores a token with owner-only permissions and removes it", async () => {
    const file = await tempFile();
    await writeStoredToken("gho_secret", { login: "octo" }, file, new Date("2026-12-18T00:00:00Z"));
    expect(await stat(file)).toMatchObject({ mode: expect.any(Number) });
    expect((await stat(file)).mode & 0o777).toBe(0o600);
    expect((await stat(join(file, ".."))).mode & 0o777).toBe(0o700);
    expect(await readStoredToken(file)).toEqual({
      token: "gho_secret",
      login: "octo",
      savedAt: "2026-12-18T00:00:00.000Z",
    });
    expect(await removeStoredToken(file)).toBe(true);
    expect(await removeStoredToken(file)).toBe(false);
    expect(await readStoredToken(file)).toBeNull();
  });

  it("tightens permissions on overwrite and treats malformed files as logged out", async () => {
    const file = await tempFile();
    await writeFile(file, "not json", { mode: 0o644 });
    expect(await readStoredToken(file)).toBeNull();
    await chmod(file, 0o644);
    await writeStoredToken("token-2", {}, file);
    expect((await stat(file)).mode & 0o777).toBe(0o600);
    expect((await readStoredToken(file))?.token).toBe("token-2");
    await writeFile(file, JSON.stringify({ token: "   " }));
    expect(await readStoredToken(file)).toBeNull();
  });

  it("prefers GITHUB_TOKEN over the stored file", async () => {
    const file = await tempFile();
    await writeStoredToken("file-token", {}, file);
    expect(await resolveAuth({ GITHUB_TOKEN: "env-token" }, file)).toEqual({ token: "env-token", source: "env" });
    expect(await resolveAuth({}, file)).toEqual({ token: "file-token", source: "file" });
    expect(await resolveAuth({}, await tempFile())).toBeNull();
  });

  it("uses explicit env auth file and client id overrides", () => {
    const env = { COLOPHON_MCP_AUTH_FILE: "/tmp/custom-auth.json", COLOPHON_CLIENT_ID: "client-123" };
    expect(authFilePath(env)).toBe("/tmp/custom-auth.json");
    expect(deviceFlowClientId(env)).toBe("client-123");
    expect(deviceFlowClientId({})).toBe("Ov23liRpc1itUcXFLL4M");
  });
});

describe("GitHub Device Flow", () => {
  it("requests a code, handles pending/slow_down and returns the token", async () => {
    const requests: { url: string; body: URLSearchParams }[] = [];
    let poll = 0;
    const sleeps: number[] = [];
    const codes: unknown[] = [];
    const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const body = init?.body instanceof URLSearchParams ? init.body : new URLSearchParams();
      requests.push({ url, body });
      if (url === "https://github.com/login/device/code") {
        return jsonResponse({ device_code: "dev", user_code: "ABCD-1234", verification_uri: "https://github.com/login/device", expires_in: 900, interval: 5 });
      }
      poll += 1;
      if (poll === 1) return jsonResponse({ error: "authorization_pending" });
      if (poll === 2) return jsonResponse({ error: "slow_down" });
      return jsonResponse({ access_token: "gho_new", scope: "public_repo", token_type: "bearer" });
    }) as typeof fetch;

    const result = await deviceFlowLogin({
      clientId: "client-123",
      fetchImpl,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      now: () => 0,
      onCode: (code) => codes.push(code),
    });
    expect(result).toEqual({ accessToken: "gho_new", scope: "public_repo", tokenType: "bearer" });
    expect(codes).toEqual([{ userCode: "ABCD-1234", verificationUri: "https://github.com/login/device", expiresIn: 900 }]);
    expect(sleeps).toEqual([5000, 5000, 10000]);
    expect(requests[0]?.body.get("client_id")).toBe("client-123");
    expect(requests[0]?.body.get("scope")).toBe("public_repo");
    expect(requests[1]?.body.get("device_code")).toBe("dev");
    expect(requests[1]?.body.get("grant_type")).toBe("urn:ietf:params:oauth:grant-type:device_code");
    expect(JSON.stringify(requests)).not.toContain("gho_new");
  });

  it("reports access_denied, expired_token, and missing device flow configuration", async () => {
    const run = (payload: unknown, status = 200) =>
      deviceFlowLogin({
        clientId: "id",
        fetchImpl: (async (input: string | URL | Request) => {
          if (String(input).endsWith("/device/code")) {
            return jsonResponse({ device_code: "d", user_code: "u", verification_uri: "v", expires_in: 60, interval: 1 });
          }
          return jsonResponse(payload, status);
        }) as typeof fetch,
        sleep: async () => undefined,
        now: () => 0,
      });
    await expect(run({ error: "access_denied" })).rejects.toMatchObject({ code: "auth_failed" });
    await expect(run({ error: "expired_token" })).rejects.toMatchObject({ code: "auth_failed" });
    await expect(run({ error: "device_flow_disabled", error_description: "enable it" })).rejects.toMatchObject({
      code: "auth_config",
      message: expect.stringContaining("enable it"),
    });
    await expect(run({ error: "device_flow_disabled" }, 400)).rejects.toMatchObject({ code: "auth_config" });
  });

  it("times out when the code expires without authorization", async () => {
    let clock = 0;
    const fetchImpl = (async (input: string | URL | Request) => {
      if (String(input).endsWith("/device/code")) {
        return jsonResponse({ device_code: "d", user_code: "u", verification_uri: "v", expires_in: 10, interval: 1 });
      }
      return jsonResponse({ error: "authorization_pending" });
    }) as typeof fetch;
    await expect(
      deviceFlowLogin({
        clientId: "id",
        fetchImpl,
        sleep: async (ms) => {
          clock += ms;
        },
        now: () => clock,
      }),
    ).rejects.toMatchObject({ code: "auth_failed", message: expect.stringContaining("过期") });
  });
});

describe("verifyGitHubToken", () => {
  it("returns the login and never includes the token in errors", async () => {
    const fetchImpl = (async (_input: string | URL | Request, init?: RequestInit) => {
      expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer good-token");
      return jsonResponse({ login: "octo", name: "Octo Cat" });
    }) as typeof fetch;
    expect(await verifyGitHubToken("good-token", fetchImpl)).toEqual({ login: "octo", name: "Octo Cat" });

    const bad = (async () => jsonResponse({ message: "Bad credentials" }, 401)) as typeof fetch;
    await expect(verifyGitHubToken("secret-token", bad)).rejects.toMatchObject({ code: "auth_failed" });
    try {
      await verifyGitHubToken("secret-token", bad);
    } catch (error) {
      expect(String(error)).not.toContain("secret-token");
    }
  });

  it("keeps the timeout active while reading a stalled response body", async () => {
    vi.useFakeTimers();
    try {
      const stalled = (async (_input: string | URL | Request, init?: RequestInit) =>
        ({
          ok: true,
          status: 200,
          json: () =>
            new Promise((_resolve, reject) => {
              init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
            }),
        }) as unknown as Response) as typeof fetch;
      const pending = verifyGitHubToken("secret-token", stalled).catch((error) => error);
      await vi.advanceTimersByTimeAsync(15_000);
      await expect(pending).resolves.toMatchObject({ code: "auth_failed" });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("CLI", () => {
  const cliFetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith("/login/device/code")) {
      return jsonResponse({ device_code: "dev", user_code: "WXYZ-9876", verification_uri: "https://github.com/login/device", expires_in: 900, interval: 1 });
    }
    if (url.endsWith("/login/oauth/access_token")) {
      return jsonResponse({ access_token: "gho_cli_secret", scope: "public_repo", token_type: "bearer" });
    }
    if (url === "https://api.github.com/user") return jsonResponse({ login: "octo", name: "Octo" });
    return jsonResponse({ message: "not found" }, 404);
  }) as typeof fetch;

  it("login stores credentials and status/logout never print the token", async () => {
    const file = await tempFile();
    const env = { COLOPHON_MCP_AUTH_FILE: file };
    const out: string[] = [];
    const err: string[] = [];
    const code = await runCli(["login"], {
      env,
      stdout: (line) => out.push(line),
      stderr: (line) => err.push(line),
      fetchImpl: cliFetch,
      sleep: async () => undefined,
      now: () => 0,
    });
    expect(code).toBe(0);
    expect(out.join("\n")).toContain("WXYZ-9876");
    expect(out.join("\n")).toContain("已登录为 @octo");
    expect(out.join("\n")).not.toContain("gho_cli_secret");
    expect(err).toEqual([]);
    expect(JSON.parse(await readFile(file, "utf8"))).toMatchObject({ token: "gho_cli_secret", login: "octo" });

    const statusOut: string[] = [];
    const statusCode = await runCli(["status"], {
      env,
      stdout: (line) => statusOut.push(line),
      stderr: () => undefined,
      fetchImpl: cliFetch,
    });
    expect(statusCode).toBe(0);
    expect(statusOut.join("\n")).toContain("已登录为 @octo");
    expect(statusOut.join("\n")).not.toContain("gho_cli_secret");

    const logoutOut: string[] = [];
    expect(await runCli(["logout"], { env, stdout: (line) => logoutOut.push(line), stderr: () => undefined })).toBe(0);
    expect(logoutOut.join("\n")).toContain("已删除");
    expect(await readStoredToken(file)).toBeNull();
    expect(await runCli(["status"], { env, stdout: () => undefined, stderr: () => undefined })).toBe(1);
  });

  it("uses GITHUB_TOKEN for status without printing it and warns on logout", async () => {
    const file = await tempFile();
    const out: string[] = [];
    const seen: string[] = [];
    const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
      if (String(input) === "https://api.github.com/user") {
        seen.push((init?.headers as Record<string, string>).Authorization ?? "");
        return jsonResponse({ login: "env-user" });
      }
      return jsonResponse({}, 404);
    }) as typeof fetch;
    const env = { GITHUB_TOKEN: "env-token-secret", COLOPHON_MCP_AUTH_FILE: file };
    expect(await runCli(["status"], { env, fetchImpl, stdout: (line) => out.push(line), stderr: () => undefined })).toBe(0);
    expect(out.join("\n")).toContain("@env-user");
    expect(out.join("\n")).not.toContain("env-token-secret");
    expect(seen).toEqual(["Bearer env-token-secret"]);
    const logoutOut: string[] = [];
    await runCli(["logout"], { env, stdout: (line) => logoutOut.push(line), stderr: () => undefined });
    expect(logoutOut.join("\n")).toContain("GITHUB_TOKEN 仍然生效");
  });

  it("prints help/version and rejects unknown commands without touching stdout protocol", async () => {
    const out: string[] = [];
    expect(await runCli(["--version"], { stdout: (line) => out.push(line) })).toBe(0);
    expect(out).toEqual([SERVER_VERSION]);
    const err: string[] = [];
    expect(await runCli(["nope"], { stdout: () => undefined, stderr: (line) => err.push(line) })).toBe(2);
    expect(err.join("\n")).toContain("未知命令");
    expect(err.join("\n")).toContain("colophon-mcp login");
  });

  it("reports login errors without printing any token", async () => {
    const err: string[] = [];
    const failing = (async (input: string | URL | Request) => {
      if (String(input).endsWith("/device/code")) {
        return jsonResponse({ error: "device_flow_disabled", error_description: "Device Flow is disabled" }, 400);
      }
      return jsonResponse({}, 500);
    }) as typeof fetch;
    const code = await runCli(["login"], {
      env: { COLOPHON_MCP_AUTH_FILE: await tempFile() },
      fetchImpl: failing,
      stdout: () => undefined,
      stderr: (line) => err.push(line),
    });
    expect(code).toBe(1);
    expect(err.join("\n")).toContain("Device Flow is disabled");
  });
});
