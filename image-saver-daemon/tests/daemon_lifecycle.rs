use std::time::Duration;

use image_saver_daemon::{
    load_env, init_tracing, resolve_bind_address, start_daemon, DaemonConfig, DEFAULT_DAEMON_BASE_URL,
};

#[tokio::test]
async fn start_daemon_serves_health_and_shuts_down() {
    load_env();
    init_tracing();

    let db_path = std::env::temp_dir().join(format!(
        "image-saver-daemon-lifecycle-{}.db",
        std::process::id()
    ));
    let _ = std::fs::remove_file(&db_path);

    let config = DaemonConfig {
        base_url: "http://127.0.0.1:0".to_string(),
        database_url: format!("sqlite:{}", db_path.to_string_lossy().replace('\\', "/")),
    };

    let handle = start_daemon(config)
        .await
        .expect("daemon must start on ephemeral port");
    let address = handle.address();
    assert_ne!(address.port(), 0);

    let client = raw_get_health(address).await;
    assert_eq!(client.get("ok").and_then(|v| v.as_bool()), Some(true));
    assert_eq!(client.get("protocol").and_then(|v| v.as_u64()), Some(1));

    handle.shutdown().await;

    tokio::time::sleep(Duration::from_millis(100)).await;
    let still_up = tokio::net::TcpStream::connect(address).await;
    assert!(
        still_up.is_err(),
        "port must be released after graceful shutdown"
    );

    let _ = std::fs::remove_file(&db_path);
}

#[test]
fn resolve_bind_address_accepts_default_loopback() {
    let addr = resolve_bind_address(DEFAULT_DAEMON_BASE_URL).expect("default URL must parse");
    assert!(addr.ip().is_loopback());
    assert_eq!(addr.port(), 8765);
}

#[test]
fn resolve_bind_address_rejects_hostname() {
    let error = resolve_bind_address("http://localhost:8765").expect_err("hostname must fail");
    assert_eq!(error.kind(), std::io::ErrorKind::InvalidInput);
}

#[test]
fn resolve_bind_address_rejects_invalid_url() {
    let error = resolve_bind_address("not a url").expect_err("invalid URL must fail");
    assert_eq!(error.kind(), std::io::ErrorKind::InvalidInput);
}

#[test]
fn resolve_bind_address_rejects_invalid_port() {
    let error =
        resolve_bind_address("http://127.0.0.1:notaport").expect_err("invalid port must fail");
    assert_eq!(error.kind(), std::io::ErrorKind::InvalidInput);
}

async fn raw_get_health(address: std::net::SocketAddr) -> serde_json::Value {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};

    let mut stream = tokio::net::TcpStream::connect(address)
        .await
        .expect("must connect to daemon");
    let request = format!(
        "GET /v1/health HTTP/1.1\r\nHost: {address}\r\nConnection: close\r\n\r\n"
    );
    stream
        .write_all(request.as_bytes())
        .await
        .expect("must write request");

    let mut buf = Vec::new();
    stream
        .read_to_end(&mut buf)
        .await
        .expect("must read response");
    let text = String::from_utf8_lossy(&buf);
    let body = text
        .split("\r\n\r\n")
        .nth(1)
        .expect("HTTP response must contain body");
    serde_json::from_str(body.trim()).expect("health body must be JSON")
}
