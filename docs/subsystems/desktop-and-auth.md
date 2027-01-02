# 子系统契约：桌面预览端（Tauri v2）、认证与代理桥接

## 职责与边界

在不引入前端 npm 桌面依赖、不破坏浏览器与 PWA 主路径的前提下，通过薄 Tauri v2 外壳（`desktop/`）提供 macOS / Windows / Linux 未签名桌面预览版；同时锁定与未来纯 Rust + CPUI 原生端（`../ColophonGUI`）一致的认证、代理与错误码边界。

## 唯一事实源与核心源码

| 模块 | 路径 | 职责 |
|---|---|---|
| 前端零依赖桌面桥 | [web/src/lib/desktop.ts](../../web/src/lib/desktop.ts) | 运行时探测 `window.__TAURI__.core.invoke`、Device Flow 桥接、钥匙串读写、结构化错误码映射与 `leaseClaimOptions()` |
| Tauri 应用入口与单实例 | [desktop/src-tauri/src/lib.rs](../../desktop/src-tauri/src/lib.rs) / [desktop/src-tauri/tauri.conf.json](../../desktop/src-tauri/tauri.conf.json) | 注册 IPC commands、`tauri-plugin-single-instance`（聚焦现有窗口）、`withGlobalTauri: true`、入口 `app/index.html` |
| GitHub Device Flow 与代理 | [desktop/src-tauri/src/auth.rs](../../desktop/src-tauri/src/auth.rs) | 公开 `CLIENT_ID`、`public_repo` scope、`reqwest` 显式开启 `system-proxy` + `socks` + `rustls-tls-native-roots` + `rustls-tls-webpki-roots`、结构化错误码 |
| 系统钥匙串 | [desktop/src-tauri/src/keychain.rs](../../desktop/src-tauri/src/keychain.rs) | macOS Keychain / Windows Credential Manager / Linux Secret Service 持久化 token |
| 外链白名单打开 | [desktop/src-tauri/src/opener.rs](../../desktop/src-tauri/src/opener.rs) | 仅允许 `https:` / `http:` / `mailto:` 外链由系统默认程序打开，拒绝危险协议 |
| 桌面端国际化映射 | [web/src/lib/i18n.ts](../../web/src/lib/i18n.ts) | 按当前界面语言把 Rust 返回的错误码渲染为单一语言提示 |

## 主运行时路径

1. **启动与单实例**：应用直接加载打包产物 `app/index.html`（无前导 `/`）；二次启动时 `tauri-plugin-single-instance` 唤醒已有主窗口；桌面端仅允许单实例，因此 `leaseClaimOptions()` 返回 `{ force: true, settleMs: 0 }`，彻底消除 `Cmd+Q` 重开时的「另一个标签页正在编辑」短暂误报。
2. **登录与免重登**：工作台通过 `desktop.ts` 先读系统钥匙串；未登录时走 GitHub Device Flow（复用公开 Client ID，无 `client_secret`），用系统浏览器打开验证页并轮询 token，成功后写入系统钥匙串，不落盘进仓库或日志。
3. **网络与错误**：桌面 GUI 启动时不继承终端 `HTTPS_PROXY`，所有请求经 `auth.rs` 构造的 `reqwest` 客户端自动走系统代理；网络/认证失败一律返回稳定英文错误码（如 `network_unreachable`、`access_denied`、`expired_token`），由前端 `i18n.ts` 翻译，禁止 Rust 拼接双语字符串。

## 关键不变量

- `web/` 不得新增 `@tauri-apps/*` npm 依赖；在普通浏览器 / PWA 环境下 `isDesktop()` 必须为 `false` 且零行为变化。
- 禁止用 `default-features = false` 静默去掉 `reqwest` 的 `system-proxy`（由 `auth::tests::reqwest_enables_system_proxy_socks_and_native_roots` 回归锁死）。
- 外链打开必须经过 `opener.rs` 白名单校验，绝不把未校验 URL 直接交给系统 shell。

## 验证命令

```bash
pnpm --filter @colophon/web test -- test/desktop.test.ts
cargo test --offline --locked --manifest-path desktop/src-tauri/Cargo.toml
cargo clippy --offline --locked --manifest-path desktop/src-tauri/Cargo.toml --all-targets -- -D warnings
```
