# Contributing to Colophon

Colophon is an open-source project maintained by a small team on a best-effort basis. Bug reports, documentation fixes, translations and focused pull requests are welcome. For anything larger than a small fix, please open an issue first so we can agree on scope.

## Ground rules

- Be kind and specific. GitHub Issues and pull requests are public; never paste tokens, `.env` files, private keys, or personal data.
- Report security issues privately through [GitHub Security Advisories](https://github.com/GakkiLov3/colophon/security/advisories/new), not in a public issue. See [SECURITY.md](./SECURITY.md).
- Do not add an AI model, API key, chat box, user-site proxy, or additional database / user-facing analytics vendor to the product. Colophon stays a local-first browser workspace plus a thin MCP layer; AI comes from the user's own agent.
- Never commit or push directly to `main`, and never rewrite Git history or force-push. Every change (including releases and normal rollbacks) goes through a short-lived branch and pull request, merged via Squash Merge after CI passes. A rollback is a new commit.
- Keep changes small and focused; avoid unrelated formatting churn.

## Local development

Requirements: macOS or Linux, Node 24, pnpm 11. The repository uses GitHub's public API in tests through stubs; no network or credentials are needed for the normal test suite.

```bash
pnpm install
pnpm verify
```

Useful narrower checks:

```bash
pnpm --filter @colophon/core typecheck && pnpm --filter @colophon/core test
pnpm --filter @colophon/mcp typecheck && pnpm --filter @colophon/mcp test && pnpm --filter @colophon/mcp build
pnpm --filter @colophon/web typecheck && pnpm --filter @colophon/web test && pnpm --filter @colophon/web build
```

`PLAN.md`, `docs/ACCEPTANCE.md`, and `docs/acceptance-*` are intentionally local-only and ignored by Git; do not commit them. Active documentation is under `docs/`. User-facing changes should update tests and the relevant docs; UI copy changes must keep Chinese and English in sync.

## Pull requests

1. Branch off `main` with a short-lived, focused branch (`feat/*`, `fix/*`, `chore/*`, `docs/*`, `release/*`, or `revert/*`). Keep one concern per PR.
2. Describe the user problem and the smallest change that fixes it.
3. Add or update tests where behavior changes.
4. Run `pnpm verify` (and the landing checks described in `web/AGENTS.md` if you changed Landing copy or layout).
5. Check that `git status` contains only intended files and no secrets or local paths that should not be public.
6. If a change affects published sites, themes or templates, note what was verified in a real production site and what remains unverified.
7. Wait for `App CI` (including `pnpm verify:landing`) to pass, then merge via **Squash Merge** (head branches are deleted automatically on merge); the external `copy-lint` / `layout check` skill checks remain a manual gate for copy or layout changes (see `web/AGENTS.md`).

## Themes and MCP

Themes live in the companion repository [`GakkiLov3/colophon-themes`](https://github.com/GakkiLov3/colophon-themes); the theme contract is documented in [docs/THEME_CONTRACT.md](./docs/THEME_CONTRACT.md). MCP changes follow [mcp/AGENTS.md](./mcp/AGENTS.md): staged writes only, `preview_changes` → `validate` → explicit user confirmation → `publish(confirm=true)`, and no raw repository paths in tool output.

## Translations and wording

The product UI and privacy/terms pages are bilingual (Chinese and English). Use neutral wording (“user”, not assumptions about occupation or identity). See [docs/FAQ.md](./docs/FAQ.md) for supported browsers and known limitations.
