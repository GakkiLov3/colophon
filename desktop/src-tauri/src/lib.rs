mod auth;
mod keychain;
mod opener;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // 单实例插件必须最先注册：重复打开时直接聚焦已有主窗口，避免多实例争抢 localStorage 租约。
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .manage(auth::AuthState::default())
        .invoke_handler(tauri::generate_handler![
            auth::auth_get_token,
            auth::auth_clear_token,
            auth::auth_start_device_flow,
            auth::auth_poll_device_flow,
            auth::auth_cancel_device_flow,
            opener::open_external_url,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Colophon desktop application");
}
