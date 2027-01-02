# Colophon 运维 Runbook（1.0）

面向维护者的生产运维手册：发布一致性、回滚、密钥轮换、监控告警、故障沟通与首周巡检。本文可公开，**不包含任何 secret 值**；所有 token / secret 只放在 Cloudflare Pages 项目、本地 `.dev.vars` 或 GoatCounter 账户中，不写入仓库、文档、日志或 Issue。

## 0. 生产环境与关键入口

| 项 | 值 |
|---|---|
| 生产站点 | `https://colophonapp.pages.dev`（Landing `/`，工作台 `/app/`） |
| 托管 | Cloudflare Pages 项目 `colophonapp`（`web/wrangler.toml`，输出 `web/dist`） |
| 源码 | GitHub `GakkiLov3/colophon`，分支 `main`；主题在独立仓库 `GakkiLov3/colophon-themes` |
| Pages Functions | `/api/token`（工作台 OAuth code 交换）、`/api/admin/session`（管理员 GitHub 登录 / 退出）、`/api/events`、`/api/site-created`、`/api/stats`（管理员会话 Cookie 或应急 Bearer token） |
| D1 | 绑定 `STATS_DB` → `colophon-stats`（匿名聚合，每日行 365 天懒清理；`rate_limit_buckets` 为 60 秒限流桶，见 [rate-limiting.md](./rate-limiting.md)） |
| 关键路径 | `/`、`/app/`、`/privacy/`、`/terms/`、`/changelog.json`、`/manifest.webmanifest`、`/app/sw.js`、`/mcp/colophon-mcp.mjs` |
| OAuth 回调 | GitHub OAuth App 的 Authorization callback URL：`https://colophonapp.pages.dev/`；工作台 scope `public_repo`，管理员登录 scope `read:user`（同一 OAuth App，Landing 按 `state` 前缀 `admin.` 转回 `/admin/stats/`） |
| 管理看板 | `https://colophonapp.pages.dev/admin/stats/`（只读；Landing 页脚隐藏 `·` 链接；仅 `STATS_ADMIN_GITHUB_ID` 指定的 GitHub 账号可登录，8 小时 HttpOnly Cookie；`STATS_ADMIN_TOKEN` 仅保留为服务端/curl Bearer 回退） |
| 健康检查工作流 | `.github/workflows/healthcheck.yml` → `scripts/healthcheck.mjs` |
| 正式发布工作流 | `.github/workflows/release.yml`（监听 `vX.Y.Z` tag：校验版本一致性与 `pnpm verify`、三端桌面构建与 clippy、生成 `SHA256SUMS.txt` 与 Sigstore Build Attestation、从 `changelog.json` 渲染双语 Release Notes、配置 Cloudflare Secrets 时自动部署 Pages 并跑 `verify:release`、自动发布 GitHub Release） |
| 桌面预览构建工作流 | `.github/workflows/desktop-preview.yml`（仅桌面端独立预览版：`desktop-preview-*` tag 或手动 `publish_release=true`，含 `SHA256SUMS.txt` 与 Build Attestation） |
| 版本与发布脚本 | `scripts/bump-version.mjs`（`pnpm version:bump`）、`scripts/release-notes.mjs`（`pnpm release:notes`）、`scripts/verify-release.mjs`（`pnpm verify:release`） |

## a. 正常发布与发布一致性核对（RC-06）

**发布顺序：** 干净工作树 → 从 `main` 切出 `release/<version>` 分支 → 运行 `pnpm version:bump <version> --init-changelog` 并补齐 `web/public/changelog.json` 与 `README*.md` 摘要 → 本地门禁全绿 → 推送分支提 PR（不直推 `main`、不 force push）→ `App CI` 全绿 → **Squash Merge** 到 `main` 并本地 `git pull --ff-only origin main` → 在该干净 `main` SHA 上创建并推送 `v<version>` annotated tag → `.github/workflows/release.yml` 自动完成全量校验、三端桌面构建、Sigstore Build Attestation、`SHA256SUMS.txt`、双语 GitHub Release（以及在仓库已配 Cloudflare Secrets 时自动部署 Pages 并核对 `verify:release`）→ 本机执行 `pnpm mcp:sync-local` 并核对 tag、Release 与线上版本。

### 发布前清单

- [ ] `git status --short` 为空，无未提交 / 未跟踪文件（尤其不要用 dirty 工作树构建或部署；`.alma/` 等本地目录不入库）。
- [ ] 在 `release/<version>` 分支执行 `pnpm version:bump <version> --init-changelog`（自动同步全部 13 处单源版本，含 `core`/`mcp`/`web`、`desktop/` `Cargo.toml` + `Cargo.lock` + `tauri.conf.json`、`CORE_VERSION`、`SERVER_VERSION`、`APP_VERSION`、`EXPECTED_VERSION`、`SECURITY.md`、`README*.md`），然后填完 `web/public/changelog.json` 首条中英标题与摘要、核对 `README*.md` 版本描述，并用 `pnpm release:notes --version <version>` 预览双语 Release Notes（无 `TODO`）。
- [ ] 本地门禁全绿：`pnpm verify`、`cargo test --offline --locked --manifest-path desktop/src-tauri/Cargo.toml`、`cargo clippy --offline --locked --manifest-path desktop/src-tauri/Cargo.toml --all-targets -- -D warnings`；`git diff --stat` 只含预期文件，无 secret。
- [ ] 通过 PR 将 `release/<version>` 合入 `main`（`App CI` 全绿后 Squash Merge），并切换回 `main` 执行 `git pull --ff-only origin main`，确认 `git log --oneline origin/main..HEAD` 为空。

### PR 合并、推 tag 自动发版与核对

```bash
# 1. 切发版分支、同步单源版本号与双语 changelog，提 PR 等 App CI 绿后 Squash Merge
git switch -c release/<version>
pnpm version:bump <version> --init-changelog
# 编辑 web/public/changelog.json 与 README*.md 摘要，预览双语 Release Notes：
pnpm release:notes --version <version>
pnpm verify
git add -A && git commit -m "release: v<version>"
git push -u origin release/<version>
gh pr create --base main --title "release: v<version>"
gh pr checks --watch
gh pr merge --squash --delete-branch

# 2. 切回 main 同步最终合并 SHA，打 annotated tag 触发 release.yml 全自动发版
git switch main && git pull --ff-only origin main
git tag -a v<version> -m "Colophon <version>"
git push origin v<version>
gh run list --workflow release.yml --limit 3
gh run watch <release-run-id>

# 3. 若 GitHub 仓库尚未配置 CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID，
#    从与 tag 相同的干净 SHA 手动部署 Cloudflare Pages 并核对（配置了 Secrets 则由 release.yml 自动完成）
git status --short                                     # 必须为空
pnpm --filter @colophon/web build
(cd web && pnpm exec wrangler pages deploy dist --project-name colophonapp --branch main)
pnpm verify:release --sha "$(git rev-parse HEAD)"

# 4. 同步本机 MCP 并最终核对 Release / tag / 构建证明
pnpm mcp:sync-local                                    # 同步本机 ~/.config/colophon-mcp/server.mjs
gh release view v<version>
git ls-remote --tags origin | grep v<version>
```

`scripts/verify-release.mjs` 为只读脚本，不会 push / tag / deploy。它接受：

- `--sha <sha>`：本次核对的提交（默认 `git rev-parse HEAD`）。若显式传入，必须等于当前 `git rev-parse HEAD`；脚本还要求工作树干净（`git status --porcelain` 为空），否则直接失败，防止把非同一 SHA 或 dirty 产物当通过。请确保本地 `dist` 由该 SHA 重新构建。
- `--dist <dir>`：本地构建目录（默认 `web/dist`）。
- `--base <url>`：核对地址（默认 `https://colophonapp.pages.dev`；也可指向 `https://<deployment-hash>.colophonapp.pages.dev`）。
- `--timeout <ms>`：单请求超时（默认 `15000`）。

脚本先核对 release context（`git-head`、`git-sha`、`git-clean`），再检查 `/`、`/app/`、`/privacy/`、`/terms/`、`/changelog.json`、`/manifest.webmanifest`、`/mcp/colophon-mcp.mjs`、`/app/sw.js` 均返回 200 且含基本标记（MCP 入口含 `get_site` / `rename_tag`）；`/app/` 引用的 `assets/app-*.js` / `assets/app-*.css` 与本地 `dist/app/index.html` 完全一致；`/app/sw.js` 的 `colophon-shell-*` 缓存名与 `dist/app/sw.js` 一致；`/changelog.json` 首条 `version` 等于 `verify-release-lib.mjs` 中的 `EXPECTED_VERSION`（当前 `1.0.3`）。任一项失败输出 `FAIL` 行并以非零退出码结束，同时给出网络错误原因（DNS / 代理 / 超时）。静态资产与 SW 缓存名可证明前端构建同源，但 **不覆盖 `web/functions/**` 与 `web/migrations/**`**；因此还必须人工核对 Cloudflare Pages 当前 Production deployment 的 `commit_hash` 等于 `--sha` 且 `commit_dirty` 为 false。

确认 `release.yml` 已在目标 tag 上全绿、Cloudflare Pages 当前 Production deployment 的 `commit_hash` 等于 `git rev-parse HEAD` 且 `commit_dirty` 为 false（见 §d）后，即完成本次正式发布。若只想演练完整构建与校验而不对外发版，可在尚未建 tag 的新版本提交或已有 tag 上触发 `gh workflow run release.yml --ref <branch-or-tag> -f dry_run=true`（若目标 tag 已存在且指向不同 commit，`verify` 会主动拒绝以防误覆写旧 Release）。

若只需发**仅桌面端**独立预览版，可对 `desktop-preview.yml` 传 `-f publish_release=true` 或推送 `desktop-preview-*` tag（自动发布 `--prerelease` 并附带 `SHA256SUMS.txt` 与 Build Attestation，不覆盖 `Latest`）。

Release 由 `scripts/release-notes.mjs` 直接从 `web/public/changelog.json` 生成中英文摘要与已知边界（未签名桌面提示、校验和与 `gh attestation verify` 命令；验收记录留本地，不上传 GitHub）。tag 必须指向最终已验证提交；若发布后才发现 tag 与线上不一致，按 §d 处理。

## b. Cloudflare Pages 回滚（RC-08）

平台前端 / Functions 出问题时，最快恢复是把 Cloudflare Pages 生产部署回滚到上一个可用版本。

1. 打开 Cloudflare Dashboard → Workers & Pages → 项目 `colophonapp` → **Deployments**。
2. 找到回滚前最后一个已确认可用的 **Production** deployment（记录 deployment ID、其 `https://<id>.colophonapp.pages.dev` URL、commit hash 与时间）。
3. 在该 deployment 的菜单选择 **Rollback**（Rollback to this deployment）并确认。
4. 立刻记录到 Issue / 本地运维记录：时间（UTC）、操作人、回滚到的 deployment ID / URL、原因、当前故障现象。
5. 核对回滚后的生产：

   ```bash
   for base in "https://colophonapp.pages.dev" "https://<deployment-id>.colophonapp.pages.dev"; do
     for path in / /app/ /changelog.json; do
       curl -fsS -o /dev/null -w "%{http_code} ${base}${path}\n" "${base}${path}"
     done
   done
   ```

   若本地保留了与该旧 deployment 匹配的 dist，可继续跑 `node scripts/verify-release.mjs --base "https://<deployment-id>.colophonapp.pages.dev" --dist <匹配该部署的本地 dist>`；通常旧 dist 已不存在，此时退化用上面的三路径 curl 核对，或在一个独立 worktree 检出旧 SHA 后构建再核对：

   ```bash
   git worktree add ../colophon-rollback <rollback-sha>
   (cd ../colophon-rollback && pnpm install --offline --frozen-lockfile && pnpm --filter @colophon/web build)
   node scripts/verify-release.mjs --base "https://<deployment-id>.colophonapp.pages.dev" --dist ../colophon-rollback/web/dist
   ```

   注意 Pages CDN 缓存约 10 分钟，生效可能有延迟；同时确认 `https://colophonapp.pages.dev` 与回滚目标一致。

**边界：**

- 平台回滚**只影响 `colophonapp.pages.dev`**（Landing、Studio、平台 Functions/统计、MCP 静态文件）。用户发布到 GitHub Pages 的站点、仓库内容、构建工作流完全不受影响。
- Cloudflare 的 deployment rollback 是重新指向已有构建，不会修改 Git 仓库；`main` 上的问题代码仍在，**必须在 `main` 上 `git revert`**（见 §c）后再按正常流程发布，否则下一次 push 可能重新部署问题版本。
- 当前固定的 Wrangler CLI（4.177.0）**没有 `wrangler pages rollback` 命令**；回滚通过 Cloudflare 控制台完成，不要依赖 CLI 子命令。
- 若回滚到旧版本后 D1 schema 不兼容（例如新迁移），优先评估迁移是否向后兼容（`0002_stats_retention.sql` 与 `0003_rate_limits.sql` 均为向后兼容的增量迁移：旧 Functions 不读取新列 / 新表）；不确定时先保留错误日志、勿反复回滚，按故障升级处理。

## c. GitHub 提交回滚 / 前滚

规则：**不 `reset --hard`、不 force push、不改写历史**；回退是新增一个 commit，且常规回滚同样走分支 + PR → CI 绿 → Squash Merge（仅 P0 线上故障需秒级止血时，可在记录事故原因后临时走管理员 bypass）。

```bash
git switch main && git pull --ff-only
git switch -c revert/<short-sha>
git revert <bad-sha>            # 或 revert 一个 merge：git revert -m 1 <merge-sha>
# 解决冲突（如有）→ pnpm verify → git push -u origin revert/<short-sha> → 提 PR 过 CI 后 Squash Merge
```

- 回滚 PR 合并进 `main` 后，等 App CI 在**新 SHA** 上全绿，再确认 Cloudflare Pages 部署同一新 SHA，并用 `scripts/verify-release.mjs` 核对（如可找到该成功版本的 dist，或直接核对关键路径与 changelog）。
- 如果坏提交包含多个不相关改动，逐个 revert；也可以前滚：开 `fix/*` 分支提 PR 修复，走同样的 CI → Squash Merge → 部署 → 核对流程。
- 用户站点回退仍按产品规则：通过新增一次只碰内容区的 commit 回退（不 force push、不改写历史）；跨主题回退先切回原主题。

## d. tag 与线上不一致、dirty deploy 漂移排查

### 先对齐事实

```bash
git fetch origin --tags
git status --short
git rev-parse HEAD
git rev-parse origin/main
git rev-parse 'v1.0.3^{commit}'
git ls-remote --tags origin | grep v1.0.3
gh release view v1.0.3
```

同时查看 Cloudflare Pages → `colophonapp` → Deployments：当前生产 deployment 的 commit hash、部署时间，以及是否标记为 **dirty**（从有未提交改动的本地工作树部署）。`scripts/verify-release.mjs` 能发现资产 / SW / changelog 与本地构建不一致。

### 常见情况与处理

| 情况 | 判断 | 处理 |
|---|---|---|
| 本地 `main` 领先 `origin/main` | `git log origin/main..HEAD` 非空 | 切新分支把本地提交迁出并提 PR 过 CI 后 Squash Merge（不要直接 push `main` 绕过保护），同步 `main` 后部署并核对 |
| tag 指向的提交未部署 / 线上是旧版本 | `git rev-parse v<version>^{commit}` 与生产 deployment commit 不一致 | 若尚未创建 Release：在确认环境干净后重新部署正确提交，再用正确提交重建 tag；**若 Release 已公开宣布：不要移动或删除 tag**，追加修复 / 发布补丁版本 |
| tag 存在但 GitHub Release 缺失 | `gh release view` 报 not found | 以该 tag 对应提交补建 Release，并核对 `gh release view` 与 `git ls-remote --tags` |
| production deployment 标记 dirty | Cloudflare 部署记录 `commit_dirty: true`（或本地未提交代码被直接部署） | 视为漂移：记录 dirty deployment ID；将预期改动经分支 PR 合入 `main`（或通过 `revert/*` PR 回滚），拉取干净 `main` SHA 重新部署并跑 `verify-release`，确认生产不再是 dirty；此后禁止用 dirty 工作树部署 |
| 线上资产 / SW 与本地构建不一致 | `verify-release` 报 `app-assets` 或 `service-worker-cache` mismatch | 先确认本地 `dist` 是由同一 SHA 刚构建的；再看 Pages 是否部署了该 SHA（传播 / CDN 缓存约 10 分钟）；不匹配就等部署完成，或回滚 / 前滚到已验证 SHA |
| 本地工作树有未提交改动 | `git status --short` 非空 | 不要直接部署；提交或暂存后再构建核对，避免再次产生 dirty 部署 |

## e. OAuth、secrets 轮换与限流排查

Cloudflare Pages 项目 `colophonapp` 的四个 secret（值不入库、不入文档、不进日志）与一个管理员配置项：

| 名称 | 用途 | 修改后是否需重新部署 |
|---|---|---|
| `GITHUB_CLIENT_SECRET` | `/api/token` 与 `/api/admin/session` 用 OAuth code 换 token | 是 |
| `STATS_ADMIN_TOKEN` | 读取 `/api/stats` 的 Bearer 应急 / 脚本回退（看板 UI 不使用） | 是 |
| `STATS_HASH_SECRET` | 匿名访客 / 建站创建者 HMAC、管理员会话 Cookie 签名 | 是（影响同日口径与管理员会话，见下） |
| `GOATCOUNTER_API_TOKEN` | 服务端只读拉取 GoatCounter 补充统计 | 是 |
| `STATS_ADMIN_GITHUB_ID` | 允许登录管理看板的单个 GitHub 不可变数字用户 ID（当前生产为 `19407928`，即 `GakkiLov3`）；不是密钥，缺失 / 非法时管理员 GitHub 登录与 Cookie 鉴权 fail closed | 是 |

通用命令（在 `web/` 下执行，交互式输入新值）：

```bash
cd web
pnpm exec wrangler pages secret put <SECRET_NAME> --project-name colophonapp
```

设置 secret 后触发一次新的生产部署（经 PR 合入 `main` 走正常发布，或从当前干净 `main` 工作树按发布流程重新部署），等待部署完成后验证。每次轮换后立刻撤销旧凭据。

### `GITHUB_CLIENT_SECRET`

1. GitHub → Settings → Developer settings → OAuth Apps → Colophon 生产 OAuth App → **Generate a new client secret**（旧 secret 暂不撤销）。
2. `pnpm exec wrangler pages secret put GITHUB_CLIENT_SECRET --project-name colophonapp`，然后重新部署并等生效。
3. 用测试账号在 `https://colophonapp.pages.dev/app/?signin=1` 验证完整登录；确认 `/api/token` 无 `exchange_failed`。
4. 用管理员 GitHub 账号在 `/admin/stats/` 验证 GitHub 登录；确认 `/api/admin/session` 返回 200 且能看到统计。再用非管理员账号确认返回 403。
5. 登录验证通过后，在原 OAuth App 页面撤销旧 client secret；若验证失败，先用旧 secret 重新写入并排查（见下），不要先撤销旧 secret。

### `STATS_ADMIN_TOKEN`（应急 / 脚本回退）

1. 生成高熵随机值（如 `openssl rand -hex 32`），不要复用其他密钥。
2. 写入 `STATS_ADMIN_TOKEN` 并重新部署。
3. 管理看板 UI 已改为 GitHub 登录，不再输入 token；用 `curl -H "Authorization: Bearer $STATS_ADMIN_TOKEN" https://colophonapp.pages.dev/api/stats?days=7` 验证新 token 返回 200、旧 token 返回 401。无需迁移数据。仅当需要完全停用静态 token 回退时才删除该 secret。

### `STATS_ADMIN_GITHUB_ID`

- 唯一允许登录管理看板的 GitHub 数字用户 ID；当前管理员 `GakkiLov3` 为 `19407928`。通过 Cloudflare 项目变量或 `pnpm exec wrangler pages secret put STATS_ADMIN_GITHUB_ID --project-name colophonapp` 写入（不是密钥，值也不进仓库），修改后重新部署。
- 更换管理员：先在 GitHub 读取新账号数字 ID（`gh api users/<login> --jq .id`），更新该配置并重新部署；旧管理员会话 Cookie 因签名绑定 ID 立即失效。不要按可变 login 判断。
- 缺失或非法时 `/api/admin/session` 返回 503 `admin_unavailable`，Cookie 鉴权拒绝；`STATS_ADMIN_TOKEN` Bearer 回退仍可读取 `/api/stats`。

### `STATS_HASH_SECRET`

- 轮换会改变当日匿名访客 HMAC：**同一 UTC 日内**旋转前后同一访客会被计成不同 hash，当日 UV 口径会偏高 / 分裂；历史每日行仍保留旧 hash，累计建站总数在 `site_created_totals` 中不受影响。尽量在 UTC 日切换附近轮换，并在轮换记录中注明 UTC 时间。该 secret 也用于管理员会话 HMAC 签名，轮换后所有管理员会被要求重新用 GitHub 登录。
- 写入 `STATS_HASH_SECRET` → 重新部署 → 验证 `/api/events`、`/api/site-created` 正常写入，`pnpm stats:report --days 1` 可读。

### `GOATCOUNTER_API_TOKEN`

- 在 GoatCounter 生产账号（`colophonapp.goatcounter.com`）Preferences → API 新建只读 token（仅 Read statistics），替换 `GOATCOUNTER_API_TOKEN` 后**必须重新部署**才生效；在 `/api/stats` 或 `/admin/stats/` 确认 GoatCounter 补充区块有数据后，再在 GoatCounter 删除旧 token。

### OAuth 回调异常排查

- 现象：GitHub 授权页报 `redirect_uri_mismatch`：检查 GitHub OAuth App 的 Authorization callback URL 是否精确为 `https://colophonapp.pages.dev/`（应用使用 `location.origin + "/"` 作为 `redirect_uri`，协议、主机、结尾 `/` 都要匹配；本地 `wrangler pages dev` 联调时回调需使用本地 origin，不要与生产混用）。
- 现象：`/api/token` 返回 403 `origin_not_allowed`：请求 `Origin` 必须与请求 URL 的 origin 完全一致（`web/functions/api/token.ts` 同源校验）；通过代理 / 自定义域名访问时检查是否被改写。
- 现象：`exchange_failed` / `bad_verification_code`：code 只能使用一次且很快过期；刷新页面重新登录；检查 `GITHUB_CLIENT_SECRET` 是否与当前 OAuth App 匹配（是否刚轮换但旧部署仍在使用）；确认 GitHub OAuth App 未被删除 / 停用。
- 现象：`state` 校验失败 / 登录后回到未登录：浏览器阻止 `sessionStorage`（隐私模式 / 第三方存储限制）或登录流程跨标签页；换普通窗口重试，确认授权 scope 包含 `public_repo`（工作台）或 `read:user`（管理员看板）。
- 现象：管理员 GitHub 登录返回 403 `forbidden`：当前 GitHub 账号数字 ID 与 `STATS_ADMIN_GITHUB_ID` 不一致；用管理员账号重试或核对配置。返回 503 `admin_unavailable`：缺少 `STATS_ADMIN_GITHUB_ID` / `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` / `STATS_HASH_SECRET`；检查 Cloudflare 生产环境变量并重新部署。登录后刷新仍要求登录：检查 Cookie `colophon_admin_session` 是否被浏览器拦截，或 `STATS_HASH_SECRET` 是否刚轮换；重新登录即可。
- 现象：登录后 API 返回 403 / 无法建站：确认授予的 token 具有 `public_repo`（用户组织可能限制 OAuth App 访问，需要在 GitHub 授权页批准组织访问）；检查 GitHub API 限流。

### 限流 / 429 排查

完整阈值、降级与验证命令见 [rate-limiting.md](./rate-limiting.md)，要点：

- 五个 API 端点均为「isolate 内存快速路径 + D1 `rate_limit_buckets` 60 秒固定窗口共享限流」两层，阈值：`/api/token` 与 `/api/admin/session` POST 共用 `token` 桶 20 次/分、`/api/events` 120 次/分、`/api/site-created` 30 次/分、`/api/stats` 120 次/分（`/api/stats` 在鉴权前限流）。超限统一返回 429 `{"error":"rate_limited"}`、`Retry-After`（1–60 秒，按固定窗口剩余时间计算）与 `Cache-Control: no-store`。
- D1 未绑定 / 缺失 `STATS_HASH_SECRET` / 查询异常 / 未迁移时自动降级为 isolate 限流（不会 500，也不写弱盐哈希到 D1）；`/api/token` 降级时也保持 20 次/分/isolate。降级期间跨 isolate 共享失效，应在修复 D1 后确认恢复正常。
- 偶发 429 属保护行为：让用户等待 `Retry-After` 秒后重试；持续大量 429 先看 Cloudflare Functions 日志是否有异常流量 / 脚本循环。若怀疑单个出口 IP 持续刷，可临时下调对应 `web/functions/api/*.ts` 阈值并走正常发布，或由 Cloudflare 侧处置。
- GitHub API 限流：在维护者本机用 `gh api rate_limit` 查看剩余额度；用户发布 / 建站遇到 GitHub 403 rate limit 时按 GitHub 重置时间等待，不重试风暴。
- 不要通过伪造 `X-Forwarded-For` 或绕过同源校验来"修" 429；先定位触发源。

## f. 监控告警、故障沟通与演练（RC-09）

### 健康检查如何工作

- `.github/workflows/healthcheck.yml` 每 30 分钟（`cron: '*/30 * * * *'`）在 GitHub 托管 runner（外部网络视角）运行 `node scripts/healthcheck.mjs`，也可在 Actions 页面手动 `Run workflow`。`concurrency: production-healthcheck` 防止重叠运行；权限只有 `contents: read` + `issues: write`，只用仓库自带的 `GITHUB_TOKEN`，无第三方 secrets。
- 检查三项：
  - `/`：HTTP 200 且正文含 `Colophon`；
  - `/app/`：HTTP 200 且正文含 `id="root"`；
  - `/changelog.json`：HTTP 200、合法 JSON、首条 `version` 非空。
- 每项带 15 秒超时，输出状态码、耗时与详情。
- **失败时**：确保 `incident` 标签存在；查找 open 的 `[Incident]` 开头且带 `incident` 标签的 Issue；已存在则评论最新失败详情，不重复建 Issue；不存在则新建 `[Incident] Production health check failing` Issue（标签 `incident`，正文列出失败项、通过数、时间与"用户已发布站点不受影响"说明）。工作流本次 run 失败，GitHub 也会发送 Actions 失败通知。
- **恢复时**：给所有 open 的 `[Incident]` Issue 评论恢复详情并关闭；不新建 Issue。
- 维护者通知依赖 GitHub 自身：每个维护者需在仓库页 **Watch → Custom → Issues 与 Actions**（或至少 Participating/Watching），并确认 GitHub 账号的通知邮箱 / 移动端推送已开启。GitHub Discussions 未启用。
- 本地只读探测：`node scripts/healthcheck.mjs --dry-run`（不调用 GitHub API，仅打印会发生的动作）；加 `--base` 可探测预览部署。

### 真实送达演练（不制造生产故障）

1. 确认自己已 Watch 仓库的 Issues / Actions 并开启通知。
2. 触发演练（会真实创建 / 更新 `[Incident]` Issue 并让该 run 失败）：

   ```bash
   gh workflow run healthcheck.yml -f simulate_failure=true
   gh run list --workflow healthcheck.yml --limit 3
   ```

   也可在 GitHub Actions 页面选择 **Production healthcheck → Run workflow**，把 `simulate_failure` 设为 true。
3. 确认 Issue 被创建（或已有 open Incident 被评论），正文明确标注 `Drill` / simulated failure，且维护者收到 GitHub 通知。
4. 恢复：再手动跑一次不带 simulate 的 `gh workflow run healthcheck.yml`（或等下一次 30 分钟定时检查），确认脚本评论恢复并关闭 Issue；记录演练时间、Issue 链接与通知是否送达。
5. 注意：`simulate_failure` 只追加一条模拟失败项，不请求也不破坏生产；演练期间如有真实故障，失败项里会同时出现真实失败，请按真实故障处理。

### 故障公告模板（给用户看）

模板在 [`.github/INCIDENT_TEMPLATE.md`](../.github/INCIDENT_TEMPLATE.md)。流程：

1. 确认不是误报后，在 GitHub Issues 新建公告（或沿用健康检查创建的 `[Incident]` Issue），加 `incident` 标签，按模板填写：**影响范围**（哪些平台功能受影响）、**明确说明不影响**已发布到 GitHub Pages 的用户站点与用户自己的仓库内容、**下次更新时间**、已采取的缓解措施与时间线。
2. 置顶该 Issue；状态变化（Investigating → Identified → Monitoring → Resolved）时更新正文或追加评论，保持每次更新时间戳与 UTC / 北京时间。
3. 恢复并关闭 Issue 前确认 `scripts/verify-release.mjs` 通过（或至少 `/`、`/app/`、`/changelog.json` 返回 200），在 Issue 里写明恢复时间与原因。
4. 用户可通过仓库 Issue 模板列表的 **Service status / 服务状态** 链接查看 open / 历史 incident。不要在公告中粘贴 token、用户仓库名或含个人数据的日志。

## g. 1.0 首周每日巡检清单

每天固定时间（如北京时间上午）执行一次并记录日期 / 结果 / 异常与跟进 Issue：

- [ ] **可用性三路径**：`node scripts/healthcheck.mjs --dry-run` 全 PASS；或手动 `for path in / /app/ /changelog.json; do curl -fsS -o /dev/null -w "%{http_code} %{url_effective}\n" "https://colophonapp.pages.dev$path"; done` 均为 200。
- [ ] **GitHub Actions 失败率**：`gh run list --workflow ci.yml --limit 20`（以及 `healthcheck.yml`）无连续失败；偶发 `verify:landing` Chrome 启动失败等基础设施噪声按历史记录判断，必要时重跑。
- [ ] **Cloudflare Pages / Functions / D1**：Dashboard → Workers & Pages → `colophonapp` → Deployments / Functions 日志，查看 5xx、`origin_not_allowed`、`rate_limited`、`exchange_failed` 与 D1 错误；查看 D1 `colophon-stats` 用量与写入是否正常（无异常增长），无 secret 暴露在日志中。
- [ ] **构建失败**：检查仓库 Actions 与用户反馈的站点构建失败；区分平台问题与用户内容 / 主题 / workflow 问题（旧站 workflow 同步指引见 FAQ）。
- [ ] **平台统计异常**：`pnpm stats:report --days 1` 与 `/admin/stats/` 对比 Landing/App 访问、建站数、GoatCounter 补充；检查 5xx 导致的事件骤降、D1 365 天清理是否正常；不记录 / 不传播个人级数据。
- [ ] **Issue 与反馈**：查看新开 Issue、`incident` 标签状态、应用内反馈；回复用户并标记重复 / 已修复。
- [ ] **证书 / 域名无意外变化**：`curl -sI https://colophonapp.pages.dev | head` 正常（无 unexpected redirect），TLS 证书有效且未临近过期（`openssl s_client -servername colophonapp.pages.dev -connect colophonapp.pages.dev:443 </dev/null 2>/dev/null | openssl x509 -noout -dates`）；Cloudflare Pages 项目域名 / 自定义域名设置无未经记录的变化；OAuth 回调 URL 未被改动。
- [ ] 周末汇总：把本周故障、演练、轮换与修复写入本地 `PLAN.md` / 对应验收或 Issue；确认 Watch 通知设置仍生效。

## 1.0 上线后真实验证记录（RC-06～RC-10）

以下演练项已随 1.0.0–1.0.3 发布周期完成（详细演练记录留存本地，不入库）；后续大版本变更可按此核对清单复演：

- [x] **RC-06 发布流程**：干净工作树 push `main` → App CI 同 SHA 全绿 → Cloudflare Pages 同 SHA 非 dirty 部署 → `scripts/verify-release.mjs --sha <sha>` 全 PASS → 创建 tag 与 Release → `gh release view` 与 `git ls-remote --tags` 核对。
- [x] **RC-07 旧站升级**：按 FAQ 步骤验证旧站 `deploy.yml` 同步与主题更新流程。
- [x] **RC-08 回滚演练**：确认 Cloudflare Pages Dashboard Rollback 流程与回滚边界（用户站点不受影响）。
- [x] **RC-09 告警演练**：通过 `workflow_dispatch` + `simulate_failure=true` 触发真实 `[Incident]` Issue 创建，随后恢复并自动关闭。
- [x] **RC-10 限流与配额**：`0003_rate_limits.sql` 迁移已应用并回读 `rate_limit_buckets`；五个 API 端点接入共享限流（详见 [rate-limiting.md](./rate-limiting.md)）；Cloudflare 通知策略已启用。
- [ ] **定期 Secrets 轮换复演**：按 §e 定期在非高峰窗口演练 `GOATCOUNTER_API_TOKEN` / `GITHUB_CLIENT_SECRET` / `STATS_ADMIN_SESSION_SECRET` 轮换（`STATS_ADMIN_SESSION_SECRET` 可独立吊销管理员 Cookie 而不打断 `STATS_HASH_SECRET` 跨天统计）。
