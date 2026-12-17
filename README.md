English | [中文](./README.zh.md)

# Colophon

> **Put your name on your own work.**
> A personal website of your own, with your name on it, in about a minute — for students who have never used a terminal.

Colophon is a website builder: sign in with your GitHub account, pick a theme, write something, and publish.
You get `https://<username>.github.io`, with your content stored as Markdown in your own repository.

- App: <https://colophonapp.pages.dev> (`/` is the landing page, `/app/` is the studio)
- Demo: <https://gakkilov3.github.io/colophon-demo/>
- License: MIT

---

## What it solves

Going from "I have a GitHub account" to "my site is live" used to take about twenty steps: create a repo, install Node, install a theme, edit config, learn Markdown, set up Actions, enable Pages, wait for builds, fix errors. Colophon compresses that into three clicks.

| | |
|---|---|
| Who it's for | Students who are not computer science majors. Assume **no terminal experience** and an existing GitHub account |
| What it's for | Portfolios, essays, résumé pages. Content is free-form; no required sections |
| How fast | About 3 minutes from sign-in to a live site; about 1 minute from editing a post to seeing it online |
| Who owns it | The student. The repo is theirs, the content is plain Markdown, and they can take it with them at any time |

**It is not**: a blog platform, a course system, a CMS, or a home-grown static site generator. The full list of non-goals is in [AGENTS.md](./AGENTS.md#4-明确不做) (Chinese).

---

## How it works

```text
Browser (studio)  ──┐
                    ├──►  core/  pure TS: content model, validation, one commit, build status
Student's agent/MCP─┘        │
                             ▼  GitHub REST API
                  Student's repository (owned by the student)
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

1. **Builds run on GitHub Actions.** We don't run a build server: rendering student content is an attack surface, and if we go down, every site goes down.
2. **Content is Markdown**, stored in the student's own repository. Switching tools, switching themes, or graduating — they can take the whole thing with them.
3. **AI is not bundled.** No models, no API keys. We provide the content contract and an MCP server; students bring their own agent.

---

## Where it is now

0.4 已交付：小笺（`notes`）落地 Fuwari / Cactus / Sphere / template 四套主题（GitHub / flomo 风格活动热力图 + 点击跳到当天，套用主题主色或单色、共享 checker 契约、不支持标签）、工作台小笺编辑与每日活动热力图；0.3.8 的并发保护与回退继续生效。上述全仓 6 路审计后的 0.4.x 加固（0.4.1 安全与数据完整性、0.4.2 主题、0.4.3 Web 可访问性、0.4.4 精简与文档）记录见 [docs/audit-0.4.x.md](./docs/audit-0.4.x.md)。0.4.6 增加应用内离开确认与「保存并离开」、登录后最近更新 / 随时可开的更新日志、工作台自然语言反馈（预览后直接开 issue），记录见 [docs/acceptance-0.4.6.md](./docs/acceptance-0.4.6.md)。0.4.7 收口剩余非阻断项：保存中背景锁键盘、前进/后退历史栈、主题本地化与多语言资源/字体去重、落地页演示链接、死文案/样式与仓库卫生，记录见 [docs/acceptance-0.4.7.md](./docs/acceptance-0.4.7.md)。下一版是 0.5 Agent 契约。
验收证据见 [docs/acceptance-0.4.md](./docs/acceptance-0.4.md)、[docs/acceptance-0.4.6.md](./docs/acceptance-0.4.6.md)、[docs/acceptance-0.4.7.md](./docs/acceptance-0.4.7.md)。

Scope, acceptance criteria, and open questions are in [PLAN.md](./PLAN.md) (Chinese).

---

## Docs

| File | What it covers | When to read it |
|---|---|---|
| [README.md](./README.md) | Project intro and quick start | First visit |
| [README.zh.md](./README.zh.md) | Chinese version of this file | 中文 |
| [AGENTS.md](./AGENTS.md) | Engineering rules and locked decisions | Before changing code |
| [PLAN.md](./PLAN.md) | What's next and what "done" means | Planning, releases |
| [LESSONS.md](./LESSONS.md) | Things that looked right but weren't | Themes, editor, verification |

The maintainer docs (`AGENTS.md`, `PLAN.md`, `LESSONS.md`) are currently written in Chinese.

---

## Repository layout

```text
core/    pure TS: content parsing and validation, single-commit publish, build status, site options. Runs in the browser and Node
web/     static landing page + studio (Vite + React); functions/api/token.ts is the only server-side code
```

Two separate repositories (not in this one):

- `colophon-template` — the skeleton behind every student repo; one shared workflow
- `colophon-themes` — every theme, one directory per theme

---

## Run locally

```bash
pnpm install

# Tests and type checking (run from the repository root)
pnpm --filter @colophon/core test
pnpm --filter @colophon/core typecheck
pnpm --filter @colophon/web typecheck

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
