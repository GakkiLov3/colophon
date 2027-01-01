# Colophon Desktop Preview (Tauri v2)

主仓内置的跨平台桌面预览版（macOS / Windows / Linux），直接复用 `web/dist` 与 `@colophon/core`，零业务双写。

- **登录方式**：复用公开 OAuth App Client ID 走 GitHub Device Flow（仅 `public_repo`，无 `client_secret`）。
- **凭据持久化**：通过系统钥匙串保存登录态（macOS Keychain / Windows Credential Manager / Linux Secret Service）；若钥匙串不可用，退回当次会话并给出温和提示。
- **外链安全**：仅允许 `https://`、`http://`、`mailto:` 与站内法律页（转发至生产站）在系统默认浏览器打开。
- **预览版说明**：当前 GitHub Actions 产物为**未签名预览版**；macOS 首次打开需右键「打开」或在「隐私与安全性」放行，Windows SmartScreen 需点「更多信息 → 仍要运行」。

## 本地开发与构建

前置环境：Node 24、pnpm 11、Rust 稳定版（已安装 `tauri-cli`：`cargo install tauri-cli --version "^2" --locked`）。

Linux 额外系统依赖（Debian / Ubuntu）：

```bash
sudo apt-get install -y libwebkit2gtk-4.1-dev build-essential curl wget file \
  libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev libsecret-1-dev
```

常用命令：

```bash
# 运行 Rust 单元测试
cargo test --manifest-path desktop/src-tauri/Cargo.toml

# 先构建前端，再检查/构建桌面端二进制（直接用 cargo 构建生产包需带 custom-protocol）
pnpm --filter @colophon/web build
cargo build --locked --release --features tauri/custom-protocol --manifest-path desktop/src-tauri/Cargo.toml

# 本地启动开发窗口（需要 tauri-cli v2）
(cd desktop && cargo tauri dev)

# 本地打包当前平台安装包（需要 tauri-cli v2）
(cd desktop && cargo tauri build)
```
