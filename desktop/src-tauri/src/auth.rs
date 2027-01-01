use std::sync::Arc;
use std::time::{Duration, Instant};

use reqwest::Client;
use serde::{Deserialize, Serialize};
use tokio::sync::{Mutex, Notify};

use crate::keychain;

/// 与 Web / MCP 复用的公开 GitHub OAuth App Client ID（Device Flow 无需 client_secret）。
pub const CLIENT_ID: &str = "Ov23liRpc1itUcXFLL4M";
pub const SCOPE: &str = "public_repo";
const DEVICE_CODE_URL: &str = "https://github.com/login/device/code";
const ACCESS_TOKEN_URL: &str = "https://github.com/login/oauth/access_token";
const REQUEST_TIMEOUT: Duration = Duration::from_secs(15);

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceCodeResponse {
    pub user_code: String,
    pub verification_uri: String,
    pub expires_in: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PollResult {
    pub token: String,
    pub persisted: bool,
}

#[derive(Debug, Clone)]
struct PendingDeviceFlow {
    generation: u64,
    device_code: String,
    interval_secs: u64,
    deadline: Instant,
}

#[derive(Default)]
struct InnerAuthState {
    generation: u64,
    pending: Option<PendingDeviceFlow>,
}

#[derive(Default)]
pub struct AuthState {
    inner: Arc<Mutex<InnerAuthState>>,
    cancel_notify: Arc<Notify>,
}

impl AuthState {
    async fn cancel(&self) {
        let mut guard = self.inner.lock().await;
        guard.generation = guard.generation.wrapping_add(1);
        guard.pending = None;
        drop(guard);
        self.cancel_notify.notify_waiters();
    }

    async fn is_current(&self, generation: u64) -> bool {
        let guard = self.inner.lock().await;
        guard.generation == generation
    }
}

#[derive(Deserialize)]
struct GitHubDeviceCodePayload {
    device_code: Option<String>,
    user_code: Option<String>,
    verification_uri: Option<String>,
    expires_in: Option<u64>,
    interval: Option<u64>,
    error: Option<String>,
    error_description: Option<String>,
}

#[derive(Deserialize)]
struct GitHubTokenPayload {
    access_token: Option<String>,
    error: Option<String>,
    error_description: Option<String>,
}

#[derive(Debug, PartialEq, Eq)]
pub enum PollDecision {
    Continue,
    SlowDown,
    Fail(String),
}

pub fn classify_device_poll_error(error: &str, description: Option<&str>) -> PollDecision {
    match error {
        "authorization_pending" => PollDecision::Continue,
        "slow_down" => PollDecision::SlowDown,
        "expired_token" => PollDecision::Fail(
            "GitHub 登录码已过期，请重新点击登录。 / GitHub sign-in code expired. Please try again."
                .to_string(),
        ),
        "access_denied" => PollDecision::Fail(
            "你取消了 GitHub 授权。 / GitHub authorization was cancelled.".to_string(),
        ),
        _ => {
            let detail = description
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or("GitHub 登录未能完成，请重试。 / GitHub sign-in failed. Please try again.");
            PollDecision::Fail(detail.to_string())
        }
    }
}

fn http_client() -> Result<Client, String> {
    Client::builder()
        .timeout(REQUEST_TIMEOUT)
        .user_agent(concat!("Colophon-Desktop/", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|_| "无法初始化网络客户端。".to_string())
}

#[tauri::command]
pub fn auth_get_token() -> Option<String> {
    keychain::get_token()
}

#[tauri::command]
pub async fn auth_clear_token(state: tauri::State<'_, AuthState>) -> Result<(), String> {
    state.cancel().await;
    keychain::clear_token();
    Ok(())
}

#[tauri::command]
pub async fn auth_cancel_device_flow(state: tauri::State<'_, AuthState>) -> Result<(), String> {
    state.cancel().await;
    Ok(())
}

#[tauri::command]
pub async fn auth_start_device_flow(
    state: tauri::State<'_, AuthState>,
) -> Result<DeviceCodeResponse, String> {
    let client = http_client()?;
    let response = client
        .post(DEVICE_CODE_URL)
        .header("Accept", "application/json")
        .form(&[("client_id", CLIENT_ID), ("scope", SCOPE)])
        .send()
        .await
        .map_err(|_| "连不上 GitHub 登录服务，请检查网络后重试。 / Could not reach GitHub sign-in. Check your network and try again.".to_string())?;

    let status = response.status();
    let payload: GitHubDeviceCodePayload = response
        .json()
        .await
        .map_err(|_| "GitHub 返回了无法解析的登录响应。 / GitHub returned an unreadable sign-in response.".to_string())?;

    if !status.is_success() {
        let detail = payload
            .error_description
            .or(payload.error)
            .unwrap_or_else(|| format!("HTTP {}", status.as_u16()));
        return Err(format!("无法发起 GitHub 登录（{detail}）。"));
    }

    let device_code = payload
        .device_code
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| "GitHub 没有返回完整的登录码。".to_string())?;
    let user_code = payload
        .user_code
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| "GitHub 没有返回完整的登录码。".to_string())?;
    let verification_uri = payload
        .verification_uri
        .filter(|s| s.starts_with("https://"))
        .unwrap_or_else(|| "https://github.com/login/device".to_string());
    let expires_in = payload.expires_in.unwrap_or(900).clamp(60, 3600);
    let interval_secs = payload.interval.unwrap_or(5).clamp(2, 60);

    let mut guard = state.inner.lock().await;
    guard.generation = guard.generation.wrapping_add(1);
    let generation = guard.generation;
    guard.pending = Some(PendingDeviceFlow {
        generation,
        device_code,
        interval_secs,
        deadline: Instant::now() + Duration::from_secs(expires_in),
    });
    drop(guard);
    state.cancel_notify.notify_waiters();

    Ok(DeviceCodeResponse {
        user_code,
        verification_uri,
        expires_in,
    })
}

#[tauri::command]
pub async fn auth_poll_device_flow(
    state: tauri::State<'_, AuthState>,
) -> Result<PollResult, String> {
    let flow = {
        let guard = state.inner.lock().await;
        guard.pending.clone()
    }
    .ok_or_else(|| "cancelled".to_string())?;

    let client = http_client()?;
    let mut wait_secs = flow.interval_secs;

    while Instant::now() < flow.deadline {
        let _ = tokio::time::timeout(
            Duration::from_secs(wait_secs),
            state.cancel_notify.notified(),
        )
        .await;

        if !state.is_current(flow.generation).await {
            return Err("cancelled".to_string());
        }

        let response = client
            .post(ACCESS_TOKEN_URL)
            .header("Accept", "application/json")
            .form(&[
                ("client_id", CLIENT_ID),
                ("device_code", flow.device_code.as_str()),
                ("grant_type", "urn:ietf:params:oauth:grant-type:device_code"),
            ])
            .send()
            .await
            .map_err(|_| "轮询 GitHub 登录状态时网络中断，请重试。 / Lost connection while waiting for GitHub sign-in.".to_string())?;

        if !state.is_current(flow.generation).await {
            return Err("cancelled".to_string());
        }

        let status = response.status();
        let payload: GitHubTokenPayload = response
            .json()
            .await
            .map_err(|_| "GitHub 登录响应异常，请重试。 / Invalid response from GitHub sign-in.".to_string())?;

        if let Some(token) = payload.access_token.filter(|s| !s.trim().is_empty()) {
            let trimmed = token.trim().to_string();
            let mut guard = state.inner.lock().await;
            if guard.generation != flow.generation {
                return Err("cancelled".to_string());
            }
            guard.pending = None;
            drop(guard);
            let persisted = keychain::set_token(&trimmed);
            return Ok(PollResult {
                token: trimmed,
                persisted,
            });
        }

        let error_code = payload.error.as_deref().unwrap_or("");
        match classify_device_poll_error(error_code, payload.error_description.as_deref()) {
            PollDecision::Continue => continue,
            PollDecision::SlowDown => {
                wait_secs = wait_secs.saturating_add(5).min(60);
                continue;
            }
            PollDecision::Fail(message) => {
                state.cancel().await;
                if !status.is_success() && error_code.is_empty() {
                    return Err(format!("GitHub 登录失败（HTTP {}）。", status.as_u16()));
                }
                return Err(message);
            }
        }
    }

    state.cancel().await;
    Err("GitHub 登录码已过期，请重新点击登录。 / GitHub sign-in code expired. Please try again.".to_string())
}

#[cfg(test)]
mod tests {
    use super::{classify_device_poll_error, PollDecision, CLIENT_ID, SCOPE};

    #[test]
    fn uses_public_client_id_and_public_repo_scope() {
        assert_eq!(CLIENT_ID, "Ov23liRpc1itUcXFLL4M");
        assert_eq!(SCOPE, "public_repo");
    }

    #[test]
    fn classifies_github_device_flow_poll_errors() {
        assert_eq!(
            classify_device_poll_error("authorization_pending", None),
            PollDecision::Continue
        );
        assert_eq!(
            classify_device_poll_error("slow_down", None),
            PollDecision::SlowDown
        );
        assert!(matches!(
            classify_device_poll_error("expired_token", None),
            PollDecision::Fail(msg) if msg.contains("过期")
        ));
        assert!(matches!(
            classify_device_poll_error("access_denied", None),
            PollDecision::Fail(msg) if msg.contains("取消")
        ));
        assert_eq!(
            classify_device_poll_error("unsupported_grant_type", Some("custom reason")),
            PollDecision::Fail("custom reason".to_string())
        );
    }
}
