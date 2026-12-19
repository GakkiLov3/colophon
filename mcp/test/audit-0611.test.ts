import { chmod, lstat, mkdtemp, readFile, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { CoreError, type GitHub } from "@colophon/core";
import { writeStoredToken } from "../src/auth";
import { runCli } from "../src/cli";
import { AgentSession, publicIssue } from "../src/session";
import { createFakeGitHub, testNotesManifest } from "./fake-github";

const tempDirs: string[] = [];
async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "colophon-mcp-audit-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  for (const dir of tempDirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

describe("MCP auth file hardening", () => {
  it("creates missing parent directories as 0700 but never chmods an existing custom directory", async () => {
    const base = await tempDir();
    const file = join(base, "nested", "auth.json");
    await writeStoredToken("token-1", {}, file);
    expect((await stat(join(base, "nested"))).mode & 0o777).toBe(0o700);
    expect((await stat(file)).mode & 0o777).toBe(0o600);

    const custom = await tempDir();
    await chmod(custom, 0o755);
    await writeStoredToken("token-2", {}, join(custom, "auth.json"));
    expect((await stat(custom)).mode & 0o777).toBe(0o755);
    expect((await stat(join(custom, "auth.json"))).mode & 0o777).toBe(0o600);
  });

  it("refuses to overwrite a symlink at the credentials path", async () => {
    const dir = await tempDir();
    const target = join(dir, "target.json");
    await writeFile(target, "keep");
    const link = join(dir, "auth.json");
    await symlink(target, link);
    await expect(writeStoredToken("token", {}, link)).rejects.toMatchObject({ code: "auth_config" });
    expect(await readFile(target, "utf8")).toBe("keep");
    expect((await lstat(link)).isSymbolicLink()).toBe(true);
  });

  it("does not save a token when Device Flow omits public_repo", async () => {
    const dir = await tempDir();
    const file = join(dir, "auth.json");
    const fetchImpl = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith("/login/device/code")) {
        return new Response(
          JSON.stringify({
            device_code: "d",
            user_code: "U",
            verification_uri: "https://github.com/login/device",
            expires_in: 60,
            interval: 1,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ access_token: "gho_x", scope: "", token_type: "bearer" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;
    const err: string[] = [];
    const code = await runCli(["login"], {
      env: { COLOPHON_MCP_AUTH_FILE: file },
      stdout: () => undefined,
      stderr: (line) => err.push(line),
      fetchImpl,
      sleep: async () => undefined,
      now: () => 0,
    });
    expect(code).toBe(1);
    expect(err.join("\n")).toContain("public_repo");
    await expect(readFile(file, "utf8")).rejects.toMatchObject({ code: "ENOENT" });
  });
});

describe("MCP session hardening", () => {
  it("does not disguise network failures as not_found when resolving a target site", async () => {
    const session = new AgentSession();
    const gh = {
      graphql: async () => ({
        viewer: {
          login: "student",
          repositories: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } },
        },
      }),
      user: async () => ({ login: "student", name: "S", avatar_url: "" }),
      request: async () => {
        throw new CoreError("network");
      },
    } as unknown as GitHub;
    await expect(session.resolveSite(gh, "other-repo")).rejects.toMatchObject({ code: "network" });
    await expect(session.resolveSite(gh, "https://example.com/student/my-site")).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(session.resolveSite(gh, "..")).rejects.toMatchObject({ code: "not_found" });
  });

  it("rejects unknown profile fields and upload payloads over the limit without leaving pending state", async () => {
    const { gh, state } = createFakeGitHub();
    const session = new AgentSession();
    await expect(
      session.updateProfile(gh, { site: "my-site", name: "X", ...({ token: "x" } as object) } as never),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(session.hasPending).toBe(false);
    await expect(
      session.uploadImage(gh, {
        site: "my-site",
        name: "huge.png",
        base64: "A".repeat(7_200_001),
      }),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(session.hasPending).toBe(false);
    expect(state.files.has("public/uploads/huge.png")).toBe(false);
  });

  it("aborts publish before committing when the tool signal is already cancelled", async () => {
    const { gh, state } = createFakeGitHub();
    const session = new AgentSession();
    await session.upsertPost(gh, { site: "my-site", slug: "cancel-me", title: "Cancel me", body: "Body." });
    const controller = new AbortController();
    controller.abort();
    await expect(session.publish(gh, "my-site", controller.signal)).rejects.toMatchObject({
      code: "invalid_input",
    });
    expect(state.head).toBe("head1");
    expect(state.files.has("src/content/posts/cancel-me.md")).toBe(false);
    expect(session.hasPending).toBe(true);
  });

  it("lists translations consistently in preview and publish summaries", async () => {
    const { gh } = createFakeGitHub();
    const session = new AgentSession();
    await session.upsertPost(gh, {
      site: "my-site",
      slug: "hello",
      translations: { en: { title: "Hello EN", body: "EN body." } },
    });
    const preview = await session.previewChanges(gh, "my-site");
    expect(preview.pending).toContainEqual(
      expect.objectContaining({ kind: "post", action: "create", slug: "hello", locale: "en" }),
    );
    const published = await session.publish(gh, "my-site");
    expect(published.summary).toContainEqual(
      expect.objectContaining({ kind: "post", action: "create", slug: "hello", locale: "en" }),
    );
  });

  it("deletes orphaned translation files for the same slug when deleting the primary entry", async () => {
    const { gh, state } = createFakeGitHub();
    state.files.set(".site.json", JSON.stringify(testNotesManifest));
    state.files.set("src/content/posts/hello.en.md", "---\ntitle: [broken\n---\n\norphan");
    const session = new AgentSession();
    const count = await session.upsertPost(gh, { site: "my-site", slug: "hello", title: "Hello", body: "Body." });
    expect(count.status).toBe("staged");
    // clear the staged edit so only the deletion remains planned
    await session.discardChanges(gh);
    const deleted = await session.deleteContent(gh, { site: "my-site", kind: "post", slug: "hello" });
    expect(deleted.status).toBe("staged");
    const preview = await session.previewChanges(gh, "my-site");
    expect((preview.changes as { locale?: string; slug?: string; action: string }[]).some(
      (entry) => entry.slug === "hello" && entry.locale === "en" && entry.action === "delete",
    )).toBe(true);
  });

  it("parses localized validation paths into slug, locale and field", () => {
    expect(
      publicIssue({
        level: "error",
        path: "posts/hello.en.md#title",
        code: "invalid_input",
        message: "bad title",
      }),
    ).toMatchObject({ scope: "post", slug: "hello", locale: "en", field: "title" });
  });

  it("rejects out-of-range get_site pagination limits", async () => {
    const { gh } = createFakeGitHub();
    const session = new AgentSession();
    await expect(session.getSite(gh, "my-site", true, { limit: 0 })).rejects.toMatchObject({
      code: "invalid_input",
    });
  });

  it("wires abort signals into staging and read tools without mutating pending", async () => {
    const { gh } = createFakeGitHub();
    const session = new AgentSession();
    const controller = new AbortController();
    controller.abort();
    await expect(
      session.upsertPost(gh, { site: "my-site", title: "T", body: "B" }, new Date(), controller.signal),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(session.updateOptions(gh, { site: "my-site", patch: { themeColorHue: 1 } }, controller.signal)).rejects.toMatchObject({
      code: "invalid_input",
    });
    await expect(session.discardChanges(gh, "my-site", controller.signal)).rejects.toMatchObject({ code: "invalid_input" });
    expect(session.pendingView()).toEqual([]);
  });

  it("preserves uploaded PNG bytes through publish", async () => {
    const { gh, state } = createFakeGitHub();
    const session = new AgentSession();
    const bytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    );
    await session.uploadImage(gh, { site: "my-site", name: "pixel.png", base64: bytes.toString("base64") });
    const published = await session.publish(gh, "my-site");
    expect(published.status).toBe("committed");
    const path = [...state.files.keys()].find((key) => key.startsWith("public/uploads/") && key.endsWith(".png"));
    expect(path).toBeTruthy();
    const committed = Buffer.from(state.files.get(path!) ?? "", "latin1");
    expect(committed.equals(bytes)).toBe(true);
  });
});
