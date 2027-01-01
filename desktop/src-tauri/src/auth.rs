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
}

#[derive(Deserialize)]
struct GitHubTokenPayload {
    access_token: Option<String>,
    error: Option<String>,
}

#[derive(Debug, PartialEq, Eq)]
pub enum PollDecision {
    Continue,
    SlowDown,
    Fail(String),
}

pub fn classify_device_poll_error(error: &str) -> PollDecision {
    match error {
        "authorization_pending" => PollDecision::Continue,
        "slow_down" => PollDecision::SlowDown,
        "expired_token" => PollDecision::Fail("expired_token".to_string()),
        "access_denied" => PollDecision::Fail("access_denied".to_string()),
        _ => PollDecision::Fail("exchange_failed".to_string()),
    }
}

fn http_client() -> Result<Client, String> {
    Client::builder()
        .timeout(REQUEST_TIMEOUT)
        .user_agent(concat!("Colophon-Desktop/", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|_| "client_init_failed".to_string())
}

fn describe_network_error(err: &reqwest::Error) -> &'static str {
    if err.is_timeout() {
        "network_timeout"
    } else if err.is_connect() {
        "network_connect"
    } else {
        "network_error"
    }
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
        .map_err(|err| describe_network_error(&err).to_string())?;

    let status = response.status();
    let payload: GitHubDeviceCodePayload = response
        .json()
        .await
        .map_err(|_| "invalid_response".to_string())?;

    if !status.is_success() {
        return Err("http_error".to_string());
    }

    let device_code = payload
        .device_code
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| "invalid_response".to_string())?;
    let user_code = payload
        .user_code
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| "invalid_response".to_string())?;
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
            .map_err(|_| "poll_network".to_string())?;

        if !state.is_current(flow.generation).await {
            return Err("cancelled".to_string());
        }

        let status = response.status();
        let payload: GitHubTokenPayload = response
            .json()
            .await
            .map_err(|_| "invalid_response".to_string())?;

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
        match classify_device_poll_error(error_code) {
            PollDecision::Continue => continue,
            PollDecision::SlowDown => {
                wait_secs = wait_secs.saturating_add(5).min(60);
                continue;
            }
            PollDecision::Fail(code) => {
                state.cancel().await;
                if !status.is_success() && error_code.is_empty() {
                    return Err("http_error".to_string());
                }
                return Err(code);
            }
        }
    }

    state.cancel().await;
    Err("expired_token".to_string())
}

#[cfg(test)]
mod tests {
    use super::{
        classify_device_poll_error, http_client, GitHubDeviceCodePayload, PollDecision, CLIENT_ID,
        DEVICE_CODE_URL, SCOPE,
    };

    #[test]
    fn uses_public_client_id_and_public_repo_scope() {
        assert_eq!(CLIENT_ID, "Ov23liRpc1itUcXFLL4M");
        assert_eq!(SCOPE, "public_repo");
    }

    #[test]
    fn reqwest_enables_system_proxy_socks_and_native_roots() {
        // GUI 应用在 macOS / Windows 上不继承终端代理环境变量，必须启用系统代理与系统根证书。
        let manifest = include_str!("../Cargo.toml");
        for required in [
            "\"system-proxy\"",
            "\"socks\"",
            "\"rustls-tls-native-roots\"",
            "\"rustls-tls-webpki-roots\"",
        ] {
            assert!(
                manifest.contains(required),
                "desktop Cargo.toml must keep reqwest feature {required}"
            );
        }
        assert!(http_client().is_ok());
    }

    #[test]
    fn classifies_github_device_flow_poll_errors() {
        assert_eq!(
            classify_device_poll_error("authorization_pending"),
            PollDecision::Continue
        );
        assert_eq!(
            classify_device_poll_error("slow_down"),
            PollDecision::SlowDown
        );
        assert_eq!(
            classify_device_poll_error("expired_token"),
            PollDecision::Fail("expired_token".to_string())
        );
        assert_eq!(
            classify_device_poll_error("access_denied"),
            PollDecision::Fail("access_denied".to_string())
        );
        assert_eq!(
            classify_device_poll_error("unsupported_grant_type"),
            PollDecision::Fail("exchange_failed".to_string())
        );
    }

    #[test]
    #[ignore = "live network check against GitHub Device Flow using OS system proxy"]
    fn live_device_code_uses_system_proxy() {
        let rt = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .expect("tokio runtime");
        let payload: GitHubDeviceCodePayload = rt.block_on(async {
            let client = http_client().expect("http_client");
            let resp = client
                .post(DEVICE_CODE_URL)
                .header("Accept", "application/json")
                .form(&[("client_id", CLIENT_ID), ("scope", SCOPE)])
                .send()
                .await
                .expect("device code request should succeed via system proxy");
            assert!(resp.status().is_success(), "HTTP {}", resp.status());
            resp.json().await.expect("valid json payload")
        });
        assert!(payload.user_code.as_deref().is_some_and(|s| !s.is_empty()));
        assert!(payload
            .verification_uri
            .as_deref()
            .is_some_and(|s| s.starts_with("https://")));
    }
}
