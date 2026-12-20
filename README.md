English | [中文](./README.zh.md)

# Colophon

> **Put your name on your own work.**
> A personal website of your own, in about a minute — no terminal required.

Colophon is a personal website publishing platform for anyone. Sign in with GitHub, pick a theme, write your content, and publish to `https://<username>.github.io`. Your content stays as Markdown in your own repository and can be taken with you at any time.

- App: <https://colophonapp.pages.dev> (`/` landing page, `/app/` studio)
- Demos (same persona, same content, different themes): [Fuwari](https://gakkilov3.github.io/colophon-demo/) · [Fuwari (fuwari)](https://gakkilov3.github.io/colophon-fuwari/) · [Firefly](https://gakkilov3.github.io/colophon-firefly/) · [Gyoza](https://gakkilov3.github.io/colophon-gyoza/) · [Whono](https://gakkilov3.github.io/colophon-whono/) · [Constructa](https://gakkilov3.github.io/colophon-constructa/) · [Starfolio](https://gakkilov3.github.io/colophon-starfolio/) · [Misthaven](https://gakkilov3.github.io/colophon-misthaven/) · [Zaggonaut](https://gakkilov3.github.io/colophon-zaggonaut/) · [Multiterm](https://gakkilov3.github.io/colophon-multiterm/) · [Cactus](https://gakkilov3.github.io/colophon-cactus/) · [Sphere](https://gakkilov3.github.io/colophon-sphere/)
- Releases: <https://github.com/GakkiLov3/colophon/releases> · License: MIT

## Features

- **No terminal or build setup**: GitHub login, guided site creation, themes, writing and publishing in the browser.
- **Your content, your repository**: posts, projects, notes and profile are plain Markdown / JSON in your own GitHub repo; GitHub Actions builds with Astro and deploys to GitHub Pages.
- **Eleven built-in themes**: Fuwari (lightweight classic), Firefly (feature flagship), Gyoza (light, cute hand-crafted), Whono (minimal two-column Chinese writing), Constructa (constructivist portfolio), Starfolio (modern developer portfolio), Misthaven (quiet minimal blog), Zaggonaut (retro high-contrast personal site), Multiterm (terminal monospace personal site), Astro Cactus, Astro Sphere, plus a minimal template; switching themes keeps content, links and settings.
- **Shared search, share and GitHub cards**: every theme searches posts and projects (never notes), offers copy-link / native share / local QR on post and project pages, and enriches GitHub cards at build time on a best-effort basis.
- **Notes with an activity heatmap**: `/notes/` shows a 365-day heatmap and a day-jump timeline; notes have no tags.
- **WYSIWYG + Markdown**: live editing, theme options, publish history and rollback, multi-tab / multi-device conflict protection, bilingual shells (Chinese / English and more).
- **Bring your own AI agent**: copy a setup prompt in Studio to connect `@colophon/mcp` from your own agent; changes are staged, validated, shown for confirmation, then published as one commit. History rollback stays in the browser.
- **Installable desktop PWA**: add the studio to your desktop on macOS / Windows, keep editing local drafts offline, and confirm updates yourself; tokens never enter the offline cache.
- **No backend of ours**: only a tiny OAuth token-exchange function; no database, no session storage, no visitor analytics. Optional stats connect directly from your browser to your own GoatCounter.

## Quick start

1. Open <https://colophonapp.pages.dev/app/> and sign in with GitHub.
2. Choose a theme, write something, and publish.
3. Come back anytime in the studio — or copy the **AI prompt** from the studio overview into your own AI agent to maintain the site through Colophon MCP.

Current release: **0.7.2** (Full studio tour and UX overhaul, with 16 MCP tools, 11 themes and an installable desktop PWA). **Help** in the top bar and the Overview guide card open a look-only 4-chapter, 17-step tour of the whole studio: overview, content (posts, notes, projects, profile), site (settings, theme, history) and the publishing flow, ending at the live-site and install steps. Welcome and Finish are centered chapter cards; other steps use margin notes whose SVG mask follows each target's measured corner radii, with click or Tab to collapse into a Continue chip and a contents menu for chapter jumps. The tour never creates, edits, deletes, switches, saves or publishes anything. The top bar now keeps brand, site switcher, Help and a consolidated account menu (changelog, feedback, three-state appearance, language, account, sign out); Login and Setup share a branded top bar and Setup puts the address choice, selected theme summary and Create button first. Contrast, rem type with a 12px floor, high-contrast / forced-colors, destructive-dialog default focus, publish-complete summary, route focus and a 390px landing cleanup ship in the same release. Progress is stored only in `localStorage["colophon.tour.v2.<owner>/<repo>"]`; v1 is not migrated. Theme upstream MIT notices from 0.7.1 are unchanged. See [Releases](https://github.com/GakkiLov3/colophon/releases), [PLAN.md](./PLAN.md) and [docs/README.md](./docs/README.md).

## Repository layout

```text
core/   pure TS: content validation, single-commit publish, build status, site options
mcp/    @colophon/mcp: stdio MCP adapter, CLI / Device Flow, single-file server
web/    static landing page + studio (Vite + React); one Pages Function for OAuth
```

Separate repositories: `colophon-template` (site skeleton and shared workflow) and `colophon-themes` (themes, contract checker and template).

## Run locally

```bash
pnpm install
pnpm --filter @colophon/core typecheck && pnpm --filter @colophon/core test
pnpm --filter @colophon/mcp typecheck && pnpm --filter @colophon/mcp test && pnpm --filter @colophon/mcp build
pnpm --filter @colophon/web typecheck && pnpm --filter @colophon/web test && pnpm --filter @colophon/web build
(cd core && pnpm smoke)   # read-only real GitHub smoke test
(cd web && npx wrangler pages dev dist --compatibility-date 2026-01-01)
```

Local OAuth setup uses `web/.dev.vars`; `GITHUB_CLIENT_SECRET` lives in the Cloudflare Pages project and `GITHUB_CLIENT_ID` is public in `web/src/lib/session.ts`.

## Docs

- [PLAN.md](./PLAN.md) — roadmap and acceptance criteria
- [AGENTS.md](./AGENTS.md) — engineering rules and locked decisions
- [LESSONS.md](./LESSONS.md) — non-obvious pitfalls we hit
- [core/README.md](./core/README.md) · [mcp/README.md](./mcp/README.md) — package guides
- [docs/README.md](./docs/README.md) — design notes, audits and release acceptance records

Maintainer docs (`AGENTS.md`, `PLAN.md`, `LESSONS.md`) are in Chinese.

## License

MIT (see [LICENSE](./LICENSE)). Themes are adapted from MIT-licensed upstream projects: each theme keeps its Colophon adaptation `LICENSE` and `LICENSE.upstream`, and every Colophon-generated site carries the current theme's license and upstream copyright notice in `THIRD_PARTY_NOTICES.md` (updated on theme switch / theme-file update). The content you write belongs to you.

## Theme capabilities

See [docs/theme-capabilities.md](./docs/theme-capabilities.md) for the Floor vs Extra capability matrix across all 11 themes, positioning labels, onboarding and theme update/upgrade guidance. The single source of capability definitions is `colophon-themes/capabilities.json`.
