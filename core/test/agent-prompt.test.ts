import { describe, expect, it } from "vitest";
import { buildAgentConnectPrompt, MCP_STANDALONE_URL } from "../src/index";

const site = { owner: "gakkilov3", repo: "my-site", url: "https://gakkilov3.github.io/my-site/" };

describe("agent connect prompt", () => {
  it("builds a site-specific Chinese prompt with the install, auth and confirmation steps", () => {
    const prompt = buildAgentConnectPrompt({ site });
    expect(prompt).toContain("https://gakkilov3.github.io/my-site/");
    expect(prompt).toContain("gakkilov3/my-site");
    expect(prompt).toContain(MCP_STANDALONE_URL);
    expect(prompt).toContain("get_site({ site: \"my-site\" })");
    expect(prompt).toContain("全局 MCP 还是项目级 MCP");
    expect(prompt).toContain("node");
    expect(prompt).toContain("login");
    expect(prompt).toContain("confirm=true");
    expect(prompt).toContain("create_site 且 confirm=true");
    expect(prompt).toContain("upsert_project");
    expect(prompt).toContain("upsert_note");
    expect(prompt).toContain("upload_image");
    expect(prompt).toContain("delete_content");
    expect(prompt).toContain("set_theme");
    expect(prompt).toContain("5MB");
    expect(prompt).toContain("preview_changes");
    expect(prompt).toContain("小笺只接受 date 和 Markdown 正文");
    expect(prompt).toContain("不要假装已经连上");
    expect(prompt).not.toMatch(/gho_|github_pat_|token=/i);
  });

  it("builds an English prompt when the interface locale is en", () => {
    const prompt = buildAgentConnectPrompt({ site, locale: "en" });
    expect(prompt).toContain("Colophon MCP");
    expect(prompt).toContain("https://gakkilov3.github.io/my-site/");
    expect(prompt).toContain("confirm=true");
    expect(prompt).toContain("create_site with confirm=true");
    expect(prompt).toContain("preview_changes");
    expect(prompt).toContain("upsert_note");
    expect(prompt).toContain("upload_image");
    expect(prompt).toContain("delete_content");
    expect(prompt).toContain("set_theme");
    expect(prompt).toContain("5MB");
    expect(prompt).toContain("do not ask me");
    expect(prompt).toContain("Do not pretend to be connected");
    expect(prompt).not.toContain("请帮我连接");
  });

  it("builds a generic prompt without inventing a site", () => {
    const prompt = buildAgentConnectPrompt({ locale: "zh", serverUrl: "https://example.test/custom.mjs" });
    expect(prompt).toContain("https://example.test/custom.mjs");
    expect(prompt).toContain("get_site({})");
    expect(prompt).toContain("先问我要不要新建");
    expect(prompt).not.toContain("gakkilov3");
    expect(prompt).not.toContain("https://colophonapp.pages.dev/mcp/colophon-mcp.mjs");
  });
});
