mod auth;
mod keychain;
mod opener;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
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
