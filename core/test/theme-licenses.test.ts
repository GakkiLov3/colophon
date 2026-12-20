import { describe, expect, it } from "vitest";
import {
  applyTheme,
  createSite,
  renderThemeNotices,
  THEME_SNAPSHOT_PATH,
  THIRD_PARTY_NOTICES_PATH,
} from "../src/site";
import { makeGitHub, manifest, site } from "./helpers";

const b64 = (text: string) => btoa(text);

const colophonLicense = `MIT License

Copyright (c) 2026 Colophon contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

const upstreamLicense = `Upstream theme: https://github.com/example/fuwari

MIT License

Copyright (c) 2024 Example Author

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

const themeFiles = [
  { path: "LICENSE", text: colophonLicense },
  { path: "LICENSE.upstream", text: upstreamLicense },
  { path: "README.md", text: "# Theme README" },
  { path: ".site.json", text: JSON.stringify(manifest) },
  { path: "page.astro", text: "export default {}" },
] as const;

function createSiteHarness(filesForTheme: readonly { path: string; text: string }[]) {
  let repoChecks = 0;
  const blobs = new Map(filesForTheme.map((file, index) => [`blob-${index}`, file.text]));
  const { gh, calls } = makeGitHub((call) => {
    if (call.path === "/user") return { body: { login: "student", name: "S", avatar_url: "" } };
    if (call.path === "/repos/student/student.github.io") {
      repoChecks += 1;
      return repoChecks === 1
        ? { status: 404, body: { message: "not found" } }
        : { body: { name: "student.github.io", default_branch: "main", private: false } };
    }
    if (call.path === "/repos/skeleton/template/generate") return { status: 201, body: {} };
    if (call.path.startsWith("/repos/themes/themes/contents/themes.json")) {
      return { body: { content: b64(JSON.stringify({ themes: [{ id: "fuwari", name: "Fuwari", dir: "themes/fuwari" }] })), type: "file" } };
    }
    if (call.path.startsWith("/repos/themes/themes/git/trees/main")) {
      return {
        body: {
          tree: [
            ...filesForTheme.map((file, index) => ({
              path: `themes/fuwari/${file.path}`,
              type: "blob",
              sha: `blob-${index}`,
            })),
            { path: "themes/fuwari/.github/workflows/x.yml", type: "blob", sha: "ignored" },
          ],
        },
      };
    }
    if (call.method === "POST" && call.path === "/graphql") return { status: 404, body: { message: "disabled" } };
    if (call.path.startsWith("/repos/themes/themes/git/blobs/")) {
      const sha = call.path.split("/").pop() ?? "";
      return { body: { content: b64(blobs.get(sha) ?? "") } };
    }
    if (call.path === "/repos/student/student.github.io/git/ref/heads/main") return { body: { object: { sha: "p" } } };
    if (call.path === "/repos/student/student.github.io/git/commits/p") return { body: { sha: "p", tree: { sha: "t0" } } };
    if (call.path === "/repos/student/student.github.io/git/trees" && call.method === "POST") return { body: { sha: "t1" } };
    if (call.path === "/repos/student/student.github.io/git/commits") return { body: { sha: "c1" } };
    if (call.path === "/repos/student/student.github.io/git/refs/heads/main") return { body: {} };
    if (call.path === "/repos/student/student.github.io/pages") return { status: 201, body: {} };
    if (call.path.startsWith("/repos/student/student.github.io/contents/.site.json")) {
      return { body: { content: b64(JSON.stringify(manifest)), type: "file" } };
    }
    return { status: 404, body: { message: "not found" } };
  });
  return { gh, calls };
}

describe("theme license notices", () => {
  it("renders the theme and upstream MIT notices without touching theme root docs", () => {
    const files = themeFiles.map((file, index) => ({
      path: file.path,
      content: { base64: b64(file.text) },
      sha: `sha-${index}`,
    }));
    const notices = renderThemeNotices({ id: "fuwari", name: "Fuwari" }, files);
    expect(notices).toContain("Fuwari");
    expect(notices).toContain("`fuwari`");
    expect(notices).toContain("Copyright (c) 2026 Colophon contributors");
    expect(notices).toContain("Upstream theme: https://github.com/example/fuwari");
    expect(notices).toContain("Copyright (c) 2024 Example Author");
    expect(notices).toContain("The above copyright notice and this permission notice shall be included");
    expect(renderThemeNotices({ id: "fuwari", name: "Fuwari" }, files.filter((file) => file.path !== "LICENSE.upstream"))).toBeNull();
    const blankUpstream = files.map((file) =>
      file.path === "LICENSE.upstream" ? { ...file, content: { base64: b64("  \n") } } : file,
    );
    expect(renderThemeNotices({ id: "fuwari", name: "Fuwari" }, blankUpstream)).toBeNull();
    expect(() =>
      renderThemeNotices(
        { id: "fuwari", name: "Fuwari" },
        files.filter((file) => file.path !== "LICENSE"),
      ),
    ).toThrow(/缺少 LICENSE/);
  });

  it("writes THIRD_PARTY_NOTICES.md when creating a site and keeps upstream root docs out of copied files", async () => {
    const { gh, calls } = createSiteHarness(themeFiles);

    await createSite(gh, {
      skeleton: { owner: "skeleton", repo: "template" },
      themes: { owner: "themes", repo: "themes" },
      themeId: "fuwari",
      repoName: "student.github.io",
    });

    const treeCall = calls.find((call) => call.path === "/repos/student/student.github.io/git/trees" && call.method === "POST");
    const entries = (treeCall?.body as { tree: { path: string; content?: string; sha?: string | null }[] }).tree;
    const paths = entries.map((entry) => entry.path);
    expect(paths).toContain(THIRD_PARTY_NOTICES_PATH);
    expect(paths).not.toContain("README.md");
    expect(paths).not.toContain("LICENSE");
    expect(paths).not.toContain("LICENSE.upstream");
    const notice = entries.find((entry) => entry.path === THIRD_PARTY_NOTICES_PATH)?.content ?? "";
    expect(notice).toContain("Upstream theme: https://github.com/example/fuwari");
    expect(notice).toContain("Copyright (c) 2024 Example Author");
    expect(notice).not.toContain("# Theme README");
    const guide = entries.find((entry) => entry.path === "AGENTS.md")?.content ?? "";
    expect(guide).toContain("THIRD_PARTY_NOTICES.md");
    expect(guide).toContain("随主题同步的许可与上游声明");
    const snapshot = JSON.parse(entries.find((entry) => entry.path === THEME_SNAPSHOT_PATH)?.content ?? "{}");
    expect(snapshot.files).toEqual([".site.json", "page.astro"]);
  });

  it("does not create a theme notice for a theme without LICENSE.upstream", async () => {
    const { gh, calls } = createSiteHarness(themeFiles.filter((file) => file.path !== "LICENSE.upstream"));
    await createSite(gh, {
      skeleton: { owner: "skeleton", repo: "template" },
      themes: { owner: "themes", repo: "themes" },
      themeId: "fuwari",
      repoName: "student.github.io",
    });
    const treeCall = calls.find((call) => call.path === "/repos/student/student.github.io/git/trees" && call.method === "POST");
    const entries = (treeCall?.body as { tree: { path: string }[] }).tree;
    expect(entries.map((entry) => entry.path)).not.toContain(THIRD_PARTY_NOTICES_PATH);
  });

  it("replaces the upstream notice on theme switch while protecting root README/LICENSE and deletes it for themes without an upstream license", async () => {
    const runSwitch = async (
      includeUpstream: boolean,
      options: { sourceId?: "old" | "new"; existingNoticePath?: string | null } = {},
    ) => {
      const api = "/repos/student/student.github.io";
      const sourceId = options.sourceId ?? "old";
      const sourceName = sourceId === "old" ? "Old" : "New";
      const existingNoticePath =
        options.existingNoticePath === undefined ? THIRD_PARTY_NOTICES_PATH : options.existingNoticePath;
      const newLicenseUpstream = "Upstream theme: https://github.com/example/new-theme\n\nMIT License\n\nCopyright (c) 2025 New Author\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the \"Software\"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n";
      const themes = { themes: [{ id: "old", name: "Old", dir: "themes/old" }, { id: "new", name: "New", dir: "themes/new" }] };
      const existingTree = {
        tree: [
          { path: "scripts/colophon-base.mjs", type: "blob", sha: "s-script" },
          { path: "README.md", type: "blob", sha: "s-readme" },
          { path: "LICENSE", type: "blob", sha: "s-license" },
          ...(existingNoticePath ? [{ path: existingNoticePath, type: "blob", sha: "s-old-notice" }] : []),
          { path: "src/data/profile.json", type: "blob", sha: "s-profile" },
          { path: "src/data/site.json", type: "blob", sha: "s-options" },
          { path: "old.astro", type: "blob", sha: "s-old" },
          { path: THEME_SNAPSHOT_PATH, type: "blob", sha: "s-snap" },
        ],
      };
      const themeTree = {
        tree: [
          { path: "themes/new/.site.json", type: "blob", sha: "t-site" },
          { path: "themes/new/page.astro", type: "blob", sha: "t-page" },
          { path: "themes/new/README.md", type: "blob", sha: "t-readme" },
          { path: "themes/new/LICENSE", type: "blob", sha: "t-license" },
          ...(includeUpstream ? [{ path: "themes/new/LICENSE.upstream", type: "blob", sha: "t-upstream" }] : []),
          { path: "themes/old/old.astro", type: "blob", sha: "t-old" },
        ],
      };
      const snapshot = JSON.stringify({
        version: 1,
        themeId: sourceId,
        files: ["old.astro", "README.md", "LICENSE", ...(existingNoticePath ? [existingNoticePath] : [])],
      });
      let capturedTree: { path: string; content?: string; sha?: string | null }[] = [];
      const { gh } = makeGitHub((call) => {
        if (call.path === api) return { body: {} };
        if (call.path === `${api}/git/ref/heads/main`) return { body: { object: { sha: "head1" } } };
        if (call.path === `${api}/git/commits/head1`) return { body: { sha: "head1", tree: { sha: "t0" } } };
        if (call.path === `${api}/git/trees/head1?recursive=1`) return { body: existingTree };
        if (call.path === `${api}/git/trees` && call.method === "POST") {
          capturedTree = (call.body as { tree: { path: string; content?: string; sha?: string | null }[] }).tree;
          return { body: { sha: "t1" } };
        }
        if (call.path === `${api}/git/commits`) return { body: { sha: "c1" } };
        if (call.path === `${api}/git/refs/heads/main`) return { body: {} };
        if (call.path.startsWith(`${api}/contents/.site.json`)) {
          return { body: { content: b64(JSON.stringify({ ...manifest, id: "new", name: "New" })), type: "file", encoding: "base64" } };
        }
        if (call.path.startsWith(`${api}/contents/src/data/profile.json`)) {
          return { body: { content: b64(JSON.stringify({ name: "Student", tagline: "", avatar: "", bio: "", email: "", social: [] })), type: "file", encoding: "base64" } };
        }
        if (call.path.startsWith(`${api}/contents/src/data/site.json`)) return { body: { content: b64("{}"), type: "file", encoding: "base64" } };
        if (call.path.startsWith(`${api}/contents/AGENTS.md`)) return { status: 404, body: { message: "not found" } };
        if (call.path.startsWith(`${api}/contents/${THEME_SNAPSHOT_PATH}`)) {
          return { body: { content: b64(snapshot), type: "file", encoding: "base64" } };
        }
        if (call.path.startsWith("/repos/themes/themes/contents/themes.json")) {
          return { body: { content: b64(JSON.stringify(themes)), type: "file" } };
        }
        if (call.path === "/repos/themes/themes/git/trees/main?recursive=1") return { body: themeTree };
        if (call.method === "POST" && call.path === "/graphql") {
          const vars = (call.body as { variables?: Record<string, string> }).variables ?? {};
          const texts: Record<string, string> = {
            "s-profile": JSON.stringify({ name: "Student", tagline: "", avatar: "", bio: "", email: "", social: [] }),
            "s-options": "{}",
            "s-old-notice": upstreamLicense,
            "t-site": JSON.stringify({ ...manifest, id: "new", name: "New" }),
            "t-page": "export default {}",
            "t-readme": "# Theme README",
            "t-license": colophonLicense,
            "t-upstream": newLicenseUpstream,
          };
          const repository: Record<string, { text: string; isBinary: boolean }> = {};
          for (const key of Object.keys(vars)) {
            if (!key.startsWith("s")) continue;
            repository[`b${key.slice(1)}`] = { text: texts[vars[key]!] ?? "", isBinary: false };
          }
          return { body: { data: { repository } } };
        }
        return { status: 404, body: { message: "not found" } };
      });

      await applyTheme(
        gh,
        { ...site, manifest: { ...manifest, id: sourceId, name: sourceName } },
        { themes: { owner: "themes", repo: "themes" }, themeId: "new" },
        { expectedParentSha: "head1" },
      );
      return capturedTree;
    };

    const switched = await runSwitch(true);
    const paths = switched.map((entry) => entry.path);
    expect(paths).not.toContain("README.md");
    expect(paths).not.toContain("LICENSE");
    const notice = switched.find((entry) => entry.path === THIRD_PARTY_NOTICES_PATH)?.content ?? "";
    expect(notice).toContain("New");
    expect(notice).toContain("Upstream theme: https://github.com/example/new-theme");
    expect(notice).toContain("Copyright (c) 2025 New Author");
    expect(notice).not.toContain("example/fuwari");
    expect(notice).not.toContain("# Theme README");

    const aliasSwitched = await runSwitch(true, { existingNoticePath: "third-party-notices.md" });
    expect(aliasSwitched.find((entry) => entry.path === "third-party-notices.md")).toMatchObject({ sha: null });
    expect(aliasSwitched.find((entry) => entry.path === THIRD_PARTY_NOTICES_PATH)?.content).toContain(
      "Upstream theme: https://github.com/example/new-theme",
    );

    const removed = await runSwitch(false);
    expect(removed.find((entry) => entry.path === THIRD_PARTY_NOTICES_PATH)).toMatchObject({ sha: null });

    const removedAlias = await runSwitch(false, { existingNoticePath: "third-party-notices.md" });
    expect(removedAlias.find((entry) => entry.path === "third-party-notices.md")).toMatchObject({ sha: null });

    const sameThemeUpdated = await runSwitch(true, { sourceId: "new", existingNoticePath: null });
    expect(sameThemeUpdated.find((entry) => entry.path === THIRD_PARTY_NOTICES_PATH)?.content).toContain(
      "Upstream theme: https://github.com/example/new-theme",
    );
    expect(sameThemeUpdated.map((entry) => entry.path)).not.toContain("README.md");
    expect(sameThemeUpdated.map((entry) => entry.path)).not.toContain("LICENSE");
  });
});
