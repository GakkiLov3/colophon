English | [中文](./README.zh.md)

# Colophon

> **Put your name on your own work.**
> A personal website of your own, in about 1–3 minutes — no terminal required.

Colophon is a personal website publishing platform for anyone. Sign in with GitHub, pick a theme, write your content, and publish to `https://<username>.github.io`. Your content stays as Markdown in your own repository and can be taken with you at any time.

- App: <https://colophonapp.pages.dev> (`/` landing page, `/app/` studio)
- Demos (same persona, same content, different themes): [Colophon demo (Fuwari)](https://gakkilov3.github.io/colophon-demo/) · [Fuwari (colophon-fuwari)](https://gakkilov3.github.io/colophon-fuwari/) · [Firefly](https://gakkilov3.github.io/colophon-firefly/) · [Gyoza](https://gakkilov3.github.io/colophon-gyoza/) · [Whono](https://gakkilov3.github.io/colophon-whono/) · [Constructa](https://gakkilov3.github.io/colophon-constructa/) · [Starfolio](https://gakkilov3.github.io/colophon-starfolio/) · [Misthaven](https://gakkilov3.github.io/colophon-misthaven/) · [Zaggonaut](https://gakkilov3.github.io/colophon-zaggonaut/) · [Multiterm](https://gakkilov3.github.io/colophon-multiterm/) · [Cactus](https://gakkilov3.github.io/colophon-cactus/) · [Sphere](https://gakkilov3.github.io/colophon-sphere/)
- Releases: <https://github.com/GakkiLov3/colophon/releases> · License: MIT · [Contributing](./CONTRIBUTING.md) · [FAQ and known limitations](./docs/FAQ.md)
- Privacy & terms: [Privacy Notice](https://colophonapp.pages.dev/privacy/) · [Terms](https://colophonapp.pages.dev/terms/) · Security: [SECURITY.md](./SECURITY.md)
- Leaving with your data: [six-step exit checklist](https://colophonapp.pages.dev/terms/#leaving) · [FAQ: how do I leave?](./docs/FAQ.md#leaving)

## Features

- **No terminal or build setup**: GitHub login, guided site creation, themes, writing and publishing in the browser.
- **Your content, your repository**: posts, projects, notes and profile are plain Markdown / JSON in your own GitHub repo; GitHub Actions builds with Astro and deploys to GitHub Pages.
- **Eleven built-in themes**: Fuwari (lightweight classic), Firefly (feature flagship), Gyoza (light, cute hand-crafted), Whono (minimal two-column Chinese writing), Constructa (constructivist portfolio), Starfolio (modern developer portfolio), Misthaven (quiet minimal blog), Zaggonaut (retro high-contrast personal site), Multiterm (terminal monospace personal site), Astro Cactus, Astro Sphere, plus a minimal template; switching themes keeps content, links and settings.
- **Shared search, share and GitHub cards**: every theme searches posts and projects (never notes), offers copy-link / native share / local QR on post and project pages, and enriches GitHub cards at build time on a best-effort basis.
- **Notes with an activity heatmap**: `/notes/` shows a 365-day heatmap and a day-jump timeline; notes have no tags.
- **WYSIWYG + Markdown**: live editing, theme options, publish history and rollback, multi-tab / multi-device conflict protection, bilingual shells (Chinese / English and more).
- **Bring your own AI agent**: copy a setup prompt in Studio to connect `@colophon/mcp` from your own agent; changes are staged, validated, shown for confirmation, then published as one commit. History rollback stays in the browser.
- **Installable desktop PWA (Chrome / Edge)**: add the studio to your desktop on macOS / Windows in desktop Chrome or Edge, keep editing local drafts offline, and confirm updates yourself; tokens never enter the offline cache. Firefox and Safari are not verified for 1.0; see [browser support and known limitations](./docs/FAQ.md).
- **Minimal backend of ours**: a tiny OAuth token-exchange function plus anonymous platform stats (D1) and a read-only GoatCounter supplement for the platform's own pages; no user session storage (only an 8-hour `HttpOnly` cookie for the read-only admin dashboard). User sites' GoatCounter still connects directly from your browser to your own account.
- **Privacy by default, stated plainly**: the public bilingual Privacy Notice documents D1, Cloudflare Web Analytics, GoatCounter and GitHub; D1 daily aggregate rows are deleted after 365 days, and the lifetime created-site count is stored without identifiers. DNT / GPC suppresses Colophon's browser-page D1 events and GoatCounter (MCP `create_site` reporting has no browser signal; Cloudflare Web Analytics is disclosed separately in the notice).

## Quick start

1. Open <https://colophonapp.pages.dev/app/> and sign in with GitHub.
2. Choose a theme, write something, and publish.
3. Come back anytime in the studio — or copy the **AI prompt** from the studio overview into your own AI agent to maintain the site through Colophon MCP.

Current release: **1.0.2** — roomier 800px setup card (side-by-side address and 2×2 consent grids, three theme actions on one row, full 16:10 thumbnail), building on **1.0.1**'s smoother first-site creation (separate create/connect views, shared theme picker/compare dialogs with draft confirmation, a skippable auto tour after first creation) plus a one-time GitHub Star prompt and first-run flow bug fixes. Previous stable release: **1.0.0** (details below and on Releases). It adds MCP `get_site.query`, `rename_tag`, `delete_tag` (18 tools), client setup guides for Claude Code / Codex / Cursor and five static workflow prompts; fixes the 1.0 audit findings across the workspace (keyboard, focus, loading/error states, safe links, bilingual copy, locked profile paths, streaming request limits); upgrades theme build dependencies to Astro 7 (plus Fuwari content-layer migration) and pins Vitest / zod / Wrangler in CI; and adds the public [Privacy Notice](https://colophonapp.pages.dev/privacy/), [Terms](https://colophonapp.pages.dev/terms/), `SECURITY.md`, contributing, FAQ, issue templates and code of conduct. Supported desktop browsers are Chrome and Edge; Firefox/Safari are unverified. The **Search engines** and **Visits** sections of Site settings each keep a **View guide ↗** link to the matching bilingual guide on `colophon-demo`; the app only builds static HTTPS links and never fetches tutorial content or sends site data. MCP is installed from the single-file server (`/mcp/colophon-mcp.mjs`, 18 tools); `@colophon/mcp` is not published to npm. See [Releases](https://github.com/GakkiLov3/colophon/releases) and [docs/README.md](./docs/README.md).

## Repository layout

```text
core/   pure TS: content validation, single-commit publish, build status, site options
mcp/    @colophon/mcp: stdio MCP adapter, CLI / Device Flow, single-file server
web/    static landing page + studio (Vite + React) + protected stats dashboard; Pages Functions for OAuth and anonymous platform stats
```

Separate repositories: `colophon-template` (site skeleton and shared workflow) and `colophon-themes` (themes, contract checker and template).

## Run locally

```bash
pnpm install
pnpm --filter @colophon/core typecheck && pnpm --filter @colophon/core test
pnpm --filter @colophon/mcp typecheck && pnpm --filter @colophon/mcp test && pnpm --filter @colophon/mcp build
pnpm --filter @colophon/web typecheck && pnpm --filter @colophon/web test && pnpm --filter @colophon/web build
(cd core && pnpm smoke)   # read-only real GitHub smoke test
(cd web && pnpm exec wrangler pages dev dist --compatibility-date 2026-01-01)
```

Local OAuth setup uses `web/.dev.vars`; `GITHUB_CLIENT_SECRET` lives in the Cloudflare Pages project and `GITHUB_CLIENT_ID` is public in `web/src/lib/session.ts`.

## Docs

- [AGENTS.md](./AGENTS.md) — engineering rules and locked decisions
- [LESSONS.md](./LESSONS.md) — non-obvious pitfalls we hit
- [core/README.md](./core/README.md) · [mcp/README.md](./mcp/README.md) — package guides
- [docs/README.md](./docs/README.md) — design notes, theme contract and operational guides

Maintainer docs (`AGENTS.md`, `LESSONS.md`) are in Chinese. Local planning and acceptance notes (`PLAN.md`, `docs/ACCEPTANCE.md`, `docs/acceptance-*`) stay local-only and are not uploaded to GitHub.

## License

MIT (see [LICENSE](./LICENSE)). Themes are adapted from MIT-licensed upstream projects: each theme keeps its Colophon adaptation `LICENSE` and `LICENSE.upstream`, and every Colophon-generated site carries the current theme's license and upstream copyright notice in `THIRD_PARTY_NOTICES.md` (updated on theme switch / theme-file update). The content you write belongs to you.

## Theme capabilities

See [docs/theme-capabilities.md](./docs/theme-capabilities.md) for the Floor vs Extra capability matrix across all 11 themes, positioning labels, onboarding and theme update/upgrade guidance. The single source of capability definitions is `colophon-themes/capabilities.json`.
