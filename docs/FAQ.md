# FAQ and known limitations / 常见问题与已知边界

## Is Colophon free? Where does my content live?

Colophon is an open-source personal website publishing tool. You sign in with GitHub, choose a theme, write Markdown, and publish to your own GitHub repository; GitHub Actions builds the site and GitHub Pages hosts it. Your Markdown, images, theme copy and settings are in your repository and can be downloaded or migrated by you. No Colophon account or password is created.

## Why is my repository public?

GitHub Pages on the free plan requires a public repository. Colophon creates a public repository and shows a notice before creation: your content, images and theme code are visible to anyone, and deleted files remain in Git history. Do not put phone numbers, home addresses, secrets or other private information in your site.

## Which browsers and systems are supported?

The desktop workspace is **verified on Chrome, Chromium and Edge** (Windows, macOS and Linux desktop, latest stable releases). Firefox, Safari, Opera, legacy Edge and mobile browsers are **not verified** for 1.0 and show a non-blocking notice (you can still browse and sign in); mobile layout is not a target. The Landing page, privacy page and terms page are responsive, but the Studio is designed for desktop use. If you use an unverified browser, keep a copy of your drafts and expect rough edges.

## How long does publishing take?

A publish usually takes about 1–3 minutes: GitHub Actions installs dependencies, runs `astro build`, and deploys Pages. GitHub Pages can also cache the previous version for up to about 10 minutes. If a build fails, open the run link from the publish bar or the build history on the Overview page; your repository is not rolled back automatically.

## Will a tour open after I create my first site? / 第一次建站后会自动弹出导览吗？

Yes — when your very first site is created, Colophon opens the look-only studio tour once the editor lease is ready. You can click **Skip tour** (or Esc) right away; it never creates, edits or publishes anything. Creating another site later, connecting an existing repository, signing in normally, or refreshing the page will not auto-open it — you can always replay it from **Help** in the top bar or the overview action card.

首次建站成功并拿到编辑权后，工作台会自动打开一次只看不写的新手导览，可随时点「跳过导览」或按 Esc 退出，不会创建、修改或发布任何内容。之后再新建第二站、连接已有站点、普通登录或刷新页面都不会自动弹；想重看可随时点顶栏「帮助」或概览引导卡。

## Can I use my own domain?

A guided custom-domain setup is **not part of 1.0**. You can configure a custom domain in GitHub Pages settings yourself; Colophon does not currently manage DNS or domain verification. A guided flow is planned after 1.0.

## Can I export or migrate my site?

Everything is already in your GitHub repository (Markdown, `src/data/*.json`, images under `public/uploads/`, `.site.json`, theme files). A one-click export/import and a migration wizard are planned after 1.0; until then, clone or download your repository. Keep `LICENSE` and `THIRD_PARTY_NOTICES.md` when redistributing theme code. To stop using Colophon entirely, follow the [exit checklist](#leaving).

<a id="leaving"></a>

## How do I leave Colophon and take my data?

Everything lives in your own GitHub repository, so leaving is six steps (the same checklist is on the bilingual [Terms — Leaving and data sovereignty](https://colophonapp.pages.dev/terms/#leaving) page):

1. **Download or clone your repository** — use **Code → Download ZIP** on the repository page, or run `git clone https://github.com/<username>/<repo>.git`. Your Markdown, images, theme copy and settings are all inside.
2. **Disable GitHub Pages** — in the repository's **Settings → Pages**, unpublish the site or set the source to None so it stops serving publicly.
3. **Clear browser-local data** — sign out from the account menu to clear the session token, site caches, drafts and GoatCounter key, then clear this site's data in your browser settings to remove the remaining `localStorage` (UI preferences, tour progress, `colophon.changelog.v1.*`, etc.). If you already revoked access and cannot open the account menu, clear this site's data directly.
4. **Revoke the GitHub OAuth grant** — under GitHub **Settings → Applications → Authorized OAuth Apps**, find and revoke Colophon; the token in the current browser tab becomes invalid immediately.
5. **Delete the repository (optional)** — use **Settings → Danger Zone → Delete this repository** if you no longer need the code or content. Free GitHub Pages requires a public repository, so back up first.
6. **Remove MCP credentials** — delete `~/.config/colophon-mcp/auth.json` on your computer if you signed in through local Colophon MCP Device Flow, or `$XDG_CONFIG_HOME/colophon-mcp/auth.json` when `XDG_CONFIG_HOME` is set (for a custom path check `COLOPHON_MCP_AUTH_FILE`); also check whether `GITHUB_TOKEN` remains in your local environment.

**Deleting content or a repository does not immediately erase every copy.** Deleted files may remain in **Git history**, forks or clones, GitHub Actions logs, GitHub Pages CDN caches (about 10 minutes) and search-engine or third-party archive caches. Never put phone numbers, home addresses, secrets or other sensitive information in a public repository; to scrub Git history you must rewrite it yourself or contact GitHub — Colophon cannot delete copies held by those platforms. See the [Privacy Notice](https://colophonapp.pages.dev/privacy/) for what the platform stores locally.

## What about cookies, analytics and privacy?

Colophon's own Landing `/` and Studio `/app/` use:

- first-party anonymous aggregate counts in Cloudflare D1 (no raw IP, User-Agent, token, GitHub id or site content stored; IP/UA hashed daily with HMAC; daily rows kept 365 days; identifier-free lifetime created-site totals);
- GoatCounter on `colophonapp.goatcounter.com` for page, referrer, browser, system, location and language summaries (read by the admin dashboard with a read-only token);
- Cloudflare Pages Analytics, which Cloudflare injects into production HTML and which may still load under DNT/GPC; DNT/GPC suppress Colophon's D1 events and GoatCounter, not Cloudflare's beacon.

The public [Privacy Notice](https://colophonapp.pages.dev/privacy/) and [Terms](https://colophonapp.pages.dev/terms/) describe data categories, storage, retention, third parties and how to clear local data. User-published sites are separate: their analytics (for example a GoatCounter code you add in Site settings) belong to you and are not proxied by Colophon.

## Why does the admin dashboard show two sets of numbers?

D1 first-party events count Landing views, Studio opens, normalized Studio routes and created sites. GoatCounter provides a richer read-only supplement (pages, referrers, browsers, systems, locations, languages). The two use different counting rules and are not expected to match exactly. The read-only dashboard at `/admin/stats/` (linked discreetly via `·` in the Landing footer) signs in through GitHub OAuth (`read:user`, checked against the maintainer's numeric GitHub ID) using an 8-hour `HttpOnly` cookie, with `STATS_ADMIN_TOKEN` kept only as a server-side Bearer fallback.

## What does MCP do? Do I need an AI API key?

No Colophon API key is needed. Colophon MCP is a local stdio server that your own AI agent (for example Claude Code, Codex, Cursor or OpenCode) can connect to. It stages content changes in memory, shows previews and validation, and only writes to GitHub after you explicitly confirm `publish(confirm=true)`. Version 1.0 has 18 tools: all 16 previous tools plus `rename_tag` and `delete_tag` (article tags only), and `get_site` supports a read-only `query` search. See [mcp/README.md](../mcp/README.md) and [mcp/prompts/](../mcp/prompts/). Browser history rollback is not exposed over MCP.

## Upgrading a 0.x site to 1.0

Updating an older Colophon site has two parts. The app can update theme files for you, but **you must sync the GitHub Actions workflow file yourself** because the app's GitHub OAuth token only has the `public_repo` scope and cannot write `.github/workflows/*` (that requires the `workflow` scope).

**1. Update theme files from the app (works as before)**

Open your site in the Studio, go to the **Theme** page and click **Update theme files** (「更新主题文件」). This syncs the current theme's files and the shared base scripts into your site repository while keeping your posts, projects, notes, profile, site settings, about page and images. Resolve any unpublished note drafts or unsaved forms first. If the remote branch has changed or conflicts, the app keeps your local edits and tells you instead of overwriting the remote.

**2. Sync `.github/workflows/deploy.yml` manually when needed**

The app does **not** update `.github/workflows/deploy.yml`. Sync it when your site's GitHub Actions build fails because of the old workflow, or when you need the 1.0 workflow fixes (updated Node / Action versions and deploy steps). Copy the latest file from [`GakkiLov3/colophon-template`](https://github.com/GakkiLov3/colophon-template/blob/main/.github/workflows/deploy.yml) (raw: `https://raw.githubusercontent.com/GakkiLov3/colophon-template/main/.github/workflows/deploy.yml`) using one of these methods:

- **GitHub web editor (needs your GitHub account, which owns the repository):** open your site repository on GitHub, open `.github/workflows/deploy.yml`, click the pencil icon to edit, replace the whole contents with the template's `deploy.yml`, and commit the change to your default branch. Your GitHub account has workflow permission; the Colophon app itself does not.
- **Local clone:** clone your site repository, copy the template workflow in, commit and push:

  ```bash
  git clone https://github.com/<your-username>/<your-site-repo>.git
  cd <your-site-repo>
  mkdir -p .github/workflows
  curl -fsSL https://raw.githubusercontent.com/GakkiLov3/colophon-template/main/.github/workflows/deploy.yml -o .github/workflows/deploy.yml
  git switch -c sync-1.0-workflow   # optional branch; open a PR or merge
  git add .github/workflows/deploy.yml
  git commit -m "chore: sync 1.0 deploy workflow"
  git push
  ```

  If you prefer not to use `curl`, download `deploy.yml` from the template repository page and copy it to `.github/workflows/deploy.yml`.

**Before upgrading**

- Back up by cloning or downloading your site repository; everything (Markdown, `src/data/*.json`, `public/uploads/`, `.site.json`, theme files, workflow) is already in Git. Note the last working commit and your current theme name, and check that your latest publish succeeded.

**After upgrading**

- Open the **Actions** tab of your site repository and confirm the newest `Deploy` run finishes successfully and the Pages deployment step succeeds.
- Open your published site URL and confirm it returns HTTP 200 and the page loads correctly. The update commit touches your site, so review the changed files if anything looks unexpected.
- **If the build fails or the site is broken:** open the failed Actions run and read the build log; report it with the log link via [GitHub Issues](https://github.com/GakkiLov3/colophon/issues) if it is a Colophon problem. To recover, go back to the previous working state with a **new commit** (do not force-push): `git revert <bad-commit>` is the fastest route for a workflow-only change, or use the app's History rollback for content. To go back to the previous theme, open **Theme** in the app, switch back to your old theme and choose **Update theme files**, then publish. GitHub Actions keeps every build in its history for reference.

## Known limitations

- **Theme supply chain**: themes are copied into your repository with their lockfiles and build tooling. Colophon audits and updates theme dependencies, but your site build runs third-party open-source packages in GitHub Actions; you are responsible for reviewing your own fork or theme updates.
- **Lazy retention cleanup**: expired D1 daily rows are deleted when the relevant stats endpoint receives a request; they may remain until that next request. The identifier-free lifetime total is not deleted with them.
- **Vercel/Cloudflare or other hosts**: custom hosting, custom domains and a self-hosted Colophon server are not supported in 1.0.
- **Real-time collaboration**: multi-tab locking exists, but simultaneous editing across browsers/devices is not real-time collaboration; use one tab at a time.
- **Feedback issues are public**: the in-app feedback dialog and the “Report this” deployment dialog open a publicly visible GitHub issue containing your GitHub username, repository and site URL. Review the preview before sending (or cancel), and never include passwords, email addresses, secrets or other private information. For account, privacy, site-deletion or security issues, use [GitHub Security Advisories](https://github.com/GakkiLov3/colophon/security/advisories/new) privately instead.
- **Third-party services**: GitHub, Cloudflare and GoatCounter process data under their own policies; availability and quotas depend on them.
- **Best-effort support**: Colophon is maintained by an individual with best-effort response times; there is no uptime SLA or legal entity behind it.

## How do I report a bug or a security issue?

Use [GitHub Issues](https://github.com/GakkiLov3/colophon/issues) only for non-sensitive bugs and feature requests (templates are provided). Public issues are visible to everyone and show your GitHub username, so do not include passwords, email addresses, secrets or other private information. For security vulnerabilities, privacy or account concerns, or site-deletion requests, report privately through [GitHub Security Advisories](https://github.com/GakkiLov3/colophon/security/advisories/new); please do not open a public issue with exploit details, secrets or personal data. See [SECURITY.md](../SECURITY.md).
