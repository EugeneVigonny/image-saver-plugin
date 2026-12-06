use image_saver_daemon::{start_daemon, DaemonConfig};

#[tokio::test]
async fn start_daemon_rejects_non_loopback_bind() {
    let config = DaemonConfig {
        base_url: "http://8.8.8.8:8765".to_string(),
        database_url: "sqlite:./unused-because-bind-fails.db".to_string(),
    };
    let result = start_daemon(config).await;
    let error = match result {
        Err(error) => error,
        Ok(_) => panic!("non-loopback bind must fail before listen"),
    };
    assert_eq!(error.kind(), std::io::ErrorKind::InvalidInput);
}

#[tokio::test]
async fn start_daemon_rejects_non_sqlite_database_url() {
    let config = DaemonConfig {
        base_url: "http://127.0.0.1:0".to_string(),
        database_url: "postgres://127.0.0.1/db".to_string(),
    };
    let result = start_daemon(config).await;
    let error = match result {
        Err(error) => error,
        Ok(_) => panic!("non-sqlite database URL must fail"),
    };
    assert_eq!(error.kind(), std::io::ErrorKind::InvalidInput);
}
