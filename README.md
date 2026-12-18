English | [中文](./README.zh.md)

# Colophon

> **Put your name on your own work.**
> A personal website of your own, with your name on it, in about a minute — no terminal required.

Colophon is a personal website publishing platform for anyone: sign in with your GitHub account, pick a theme, write something, and publish.
You get `https://<username>.github.io`, with your content stored as Markdown in your own repository.

- App: <https://colophonapp.pages.dev> (`/` is the landing page, `/app/` is the studio)
- Demo: <https://gakkilov3.github.io/colophon-demo/> · Theme demos: [Cactus](https://gakkilov3.github.io/colophon-cactus/) · [Sphere](https://gakkilov3.github.io/colophon-sphere/)
- Releases: <https://github.com/GakkiLov3/colophon/releases>
- License: MIT

---

## What it solves

Going from "I have a GitHub account" to "my site is live" used to take about twenty steps: create a repo, install Node, install a theme, edit config, learn Markdown, set up Actions, enable Pages, wait for builds, fix errors. Colophon compresses that into three clicks.

| | |
|---|---|
| Who it's for | Anyone who wants a personal site without touching the terminal or build config. An existing GitHub account is the only prerequisite; no programming required, no limit on profession or content |
| What it's for | Personal introductions, portfolios, essays, notes — free-form, with no required sections |
| How fast | About 3 minutes from sign-in to a live site; about 1 minute from editing a post to seeing it online |
| Who owns it | You. The repo is yours, the content is plain Markdown, and you can take it with you at any time |

**It is not**: a blog platform, a CMS, or a home-grown static site generator. The full list of non-goals is in [AGENTS.md](./AGENTS.md#4-明确不做) (Chinese).

---

## How it works

```text
Browser (studio)  ──┐
                    ├──►  core/  pure TS: content model, validation, one commit, build status
Your agent/MCP     ─┘        │
                             ▼  GitHub REST API
                  Your repository (owned by you)
                  ├── src/content/posts/*.md
                  ├── src/content/notes/*.md
                  ├── src/content/projects/*.md
                  ├── src/data/profile.json, site.json
                  ├── .site.json        ← theme manifest, read by the app
                  └── .github/workflows/deploy.yml
                             │  Actions: install → astro build → deploy Pages
                             ▼
                  https://<username>.github.io
```

Three trade-offs:

1. **Builds run on GitHub Actions.** We don't run a build server: rendering user content is an attack surface, and if we go down, every site goes down.
2. **Content is Markdown**, stored in your own repository. Switching tools, switching themes, or moving on — you can take the whole thing with you.
3. **AI is not bundled.** No models, no API keys. We provide the content contract and an MCP server; users bring their own agent.

---

## Where it is now

Current release is **0.5.3 — Agent contract**: four built-in themes (Fuwari, Cactus, Sphere, template) share the contract-driven theme kit; notes publish as Markdown with a 365-day activity heatmap and day-jump timeline; the studio provides WYSIWYG editing, live theme options, publish history/rollback, concurrency protection, in-app leave confirmation, changelog and feedback.

0.5 adds a per-site `AGENTS.md` guide, guarded single-commit agent publishing, and `@colophon/mcp`: a downloadable single-file stdio server, Device Flow login, a copyable AI prompt in Studio so users can connect their own agent without hand-editing configuration, and clear staged changes with explicit confirmation before publishing. 0.5.1 hardens site-setting validation, nested merges, unknown-field preservation and bilingual tool guidance; 0.5.2 clears re-audit low residuals. 0.5.3 expands MCP to 16 tools: read-only staged previews, site reads by kind or slug, rich template metadata, project and note editing, validated image uploads, guarded content deletion and confirmed theme switching with content preservation. History rollback stays browser-only. See [docs/acceptance-0.5.md](./docs/acceptance-0.5.md), [docs/acceptance-0.5.2.md](./docs/acceptance-0.5.2.md) and [docs/acceptance-0.5.3.md](./docs/acceptance-0.5.3.md) for acceptance evidence.

Next is **0.6.0 — desktop PWA (macOS / Windows)** — install-to-desktop entry, offline app shell and offline notice — followed by 0.6.x / 1.0 polish and public release; see [PLAN.md](./PLAN.md), with release notes in [GitHub Releases](https://github.com/GakkiLov3/colophon/releases) and acceptance records and audits indexed in [docs/README.md](./docs/README.md).

## Docs

| File | What it covers | When to read it |
|---|---|---|
| [README.md](./README.md) | Project intro and quick start | First visit |
| [README.zh.md](./README.zh.md) | Chinese version of this file | 中文 |
| [AGENTS.md](./AGENTS.md) | Engineering rules and locked decisions | Before changing code |
| [PLAN.md](./PLAN.md) | What's next and what "done" means | Planning, releases |
| [LESSONS.md](./LESSONS.md) | Things that looked right but weren't | Themes, editor, verification |
| [docs/README.md](./docs/README.md) | Index of design notes, audits, and release acceptance records | Looking for evidence or history |
| [core/README.md](./core/README.md) | Core module map, tests, and smoke tests | Working on the content/publish engine |
| [mcp/README.md](./mcp/README.md) | Building `@colophon/mcp`, its tools, login, and security rules | Using or building the 0.5 agent contract (Chinese) |

The maintainer docs (`AGENTS.md`, `PLAN.md`, `LESSONS.md`) are currently written in Chinese.

---

## Repository layout

```text
core/    pure TS: content parsing and validation, single-commit publish, build status, site options. Runs in the browser and Node
mcp/     @colophon/mcp: stdio MCP adapter, CLI/Device Flow and the single-file server published for user agents
web/     static landing page + studio (Vite + React); functions/api/token.ts is the only server-side code
```

Two separate repositories (not in this one):

- `colophon-template` — the skeleton behind every user repo; one shared workflow
- `colophon-themes` — every theme, one directory per theme, with the contract checker and template theme

---

## Run locally

```bash
pnpm install

# Tests and type checking (run from the repository root)
pnpm --filter @colophon/core typecheck
pnpm --filter @colophon/core test
pnpm --filter @colophon/mcp typecheck
pnpm --filter @colophon/mcp test
pnpm --filter @colophon/mcp build
pnpm --filter @colophon/web typecheck
pnpm --filter @colophon/web test

# Real GitHub smoke test (read-only)
(cd core && pnpm smoke)

# Studio: it needs Pages Functions, so build first and serve with wrangler
pnpm --filter @colophon/web build
(cd web && npx wrangler pages dev dist --compatibility-date 2026-01-01)
```

The OAuth `GITHUB_CLIENT_SECRET` lives in the Cloudflare Pages project; for local development put it in `web/.dev.vars` (already gitignored). `GITHUB_CLIENT_ID` is public and lives in `web/src/lib/session.ts`.

## Deploy

```bash
cd web && pnpm build
npx wrangler pages deploy dist --project-name colophonapp
```

## Add a theme

1. Create `themes/<id>/` in `colophon-themes` and drop in a complete Astro project
2. Meet the content contract, required routes, head output, i18n, and image rules in [AGENTS.md §8](./AGENTS.md#8-主题契约) (Chinese)
3. Include `.site.json` (package manager, Node version, build command, output directory, `rewriteBase`, supported languages, routes, and options)
4. Add one entry to `colophon-themes/themes.json` and push to `main`
5. Create a test site in the browser, publish one edit, and verify every required route and the sub-path build

No changes to this repository are needed.

---

## License

MIT (see [LICENSE](./LICENSE)). Themes are forks of their upstream projects and are also released under MIT; the content you write belongs to you.
