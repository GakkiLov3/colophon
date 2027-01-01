use keyring::{Entry, Error as KeyringError};

const KEYCHAIN_SERVICE: &str = "dev.colophon.desktop";
const KEYCHAIN_ACCOUNT: &str = "github-oauth-token";

fn entry() -> Result<Entry, KeyringError> {
    Entry::new(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT)
}

/// 从系统钥匙串读取 GitHub OAuth token；不存在或不可访问时静默返回 None，绝不打印凭据。
pub fn get_token() -> Option<String> {
    let entry = entry().ok()?;
    match entry.get_password() {
        Ok(value) => {
            let trimmed = value.trim();
            if trimmed.is_empty() {
                None
            } else {
                Some(trimmed.to_string())
            }
        }
        Err(_) => None,
    }
}

/// 写入系统钥匙串；失败时返回 false（由上层保留当次会话并温和提示，不阻断登录）。
pub fn set_token(token: &str) -> bool {
    let trimmed = token.trim();
    if trimmed.is_empty() {
        return false;
    }
    let Ok(entry) = entry() else {
        return false;
    };
    entry.set_password(trimmed).is_ok()
}

/// 删除系统钥匙串中的 token；不存在时按成功处理。
pub fn clear_token() {
    if let Ok(entry) = entry() {
        let _ = entry.delete_credential();
    }
}
