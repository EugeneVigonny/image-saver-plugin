use std::time::Duration;

use image_saver_daemon::{start_daemon, DaemonConfig};

#[tokio::test]
async fn daemon_handle_drop_requests_shutdown() {
    let db_path = std::env::temp_dir().join(format!(
        "image-saver-daemon-drop-{}.db",
        std::process::id()
    ));
    let _ = std::fs::remove_file(&db_path);

    let address = {
        let handle = start_daemon(DaemonConfig {
            base_url: "http://127.0.0.1:0".to_string(),
            database_url: format!("sqlite:{}", db_path.to_string_lossy().replace('\\', "/")),
        })
        .await
        .expect("daemon must start");
        let address = handle.address();
        drop(handle);
        address
    };

    let mut released = false;
    for _ in 0..50 {
        tokio::time::sleep(Duration::from_millis(50)).await;
        if tokio::net::TcpStream::connect(address).await.is_err() {
            released = true;
            break;
        }
    }
    assert!(released, "drop must eventually free the listen port");
    let _ = std::fs::remove_file(db_path);
}
