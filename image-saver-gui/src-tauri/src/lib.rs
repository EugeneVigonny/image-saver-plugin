use std::sync::Mutex;

use image_saver_daemon::{
    default_database_url, init_tracing, start_daemon, DaemonConfig, DaemonHandle,
    DEFAULT_DAEMON_BASE_URL, DATABASE_URL_ENV,
};
use tauri::{Manager, RunEvent};

struct EmbeddedDaemon(Mutex<Option<DaemonHandle>>);

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    init_tracing();

    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let database_url =
                std::env::var(DATABASE_URL_ENV).unwrap_or_else(|_| default_database_url());

            let config = DaemonConfig {
                base_url: DEFAULT_DAEMON_BASE_URL.to_string(),
                database_url,
            };

            let handle = match tauri::async_runtime::block_on(start_daemon(config)) {
                Ok(handle) => handle,
                Err(error) => {
                    show_daemon_error(&error);
                    return Err(error.into());
                }
            };

            app.manage(EmbeddedDaemon(Mutex::new(Some(handle))));
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app_handle, event| {
            if let RunEvent::Exit = event {
                shutdown_embedded_daemon(app_handle);
            }
        });
}

fn shutdown_embedded_daemon(app: &tauri::AppHandle) {
    let Some(state) = app.try_state::<EmbeddedDaemon>() else {
        return;
    };
    let Ok(mut guard) = state.0.lock() else {
        return;
    };
    if let Some(handle) = guard.take() {
        tauri::async_runtime::block_on(handle.shutdown());
    }
}

fn show_daemon_error(error: &std::io::Error) {
    let message = format!(
        "Не удалось запустить встроенный демон на 127.0.0.1:8765.\n\n{error}\n\nЗакройте другой экземпляр Image Saver или освободите порт."
    );
    rfd::MessageDialog::new()
        .set_level(rfd::MessageLevel::Error)
        .set_title("Image Saver")
        .set_description(&message)
        .show();
}
