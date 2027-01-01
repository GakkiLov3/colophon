use tauri_plugin_opener::OpenerExt;
use url::Url;

/// 仅放行显式安全协议，阻止 file://、javascript:、data: 或自定义本地协议被触发。
pub fn validate_external_url(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.chars().any(|c| c.is_control()) {
        return Err("invalid_url".to_string());
    }
    let parsed = Url::parse(trimmed).map_err(|_| "invalid_url".to_string())?;
    match parsed.scheme() {
        "https" | "http" | "mailto" => Ok(parsed.to_string()),
        _ => Err("unsupported_scheme".to_string()),
    }
}

#[tauri::command]
pub fn open_external_url(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let safe = validate_external_url(&url)?;
    app.opener()
        .open_url(safe, None::<&str>)
        .map_err(|_| "open_failed".to_string())
}

#[cfg(test)]
mod tests {
    use super::validate_external_url;

    #[test]
    fn allows_safe_external_schemes() {
        assert_eq!(
            validate_external_url("https://github.com/login/device").unwrap(),
            "https://github.com/login/device"
        );
        assert_eq!(
            validate_external_url("http://example.com/demo").unwrap(),
            "http://example.com/demo"
        );
        assert_eq!(
            validate_external_url("mailto:hi@example.com").unwrap(),
            "mailto:hi@example.com"
        );
    }

    #[test]
    fn rejects_unsafe_or_malformed_urls() {
        for bad in [
            "",
            "   ",
            "javascript:alert(1)",
            "file:///etc/passwd",
            "data:text/html,hi",
            "ssh://example.com",
            "https://example.com/\nfoo",
            "/relative/path",
        ] {
            assert!(validate_external_url(bad).is_err(), "expected error for {bad}");
        }
    }
}
