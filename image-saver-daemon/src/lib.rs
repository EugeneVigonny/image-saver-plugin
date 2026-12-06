//! Image Saver HTTP daemon library.
//!
//! Used by the standalone CLI binary and by the Tauri desktop host (embedded).

pub mod application;
pub mod infrastructure;
pub mod interface;

use std::{
    net::{IpAddr, SocketAddr},
    path::PathBuf,
    str::FromStr,
    sync::Arc,
};

use sqlx::{
    SqlitePool,
    sqlite::{SqliteConnectOptions, SqlitePoolOptions},
};
use tokio::{
    net::TcpListener,
    sync::{oneshot, RwLock},
    task::JoinHandle,
};
use tower_http::cors::{Any, CorsLayer};
use tracing::{info, warn};
use tracing_subscriber::{EnvFilter, fmt, layer::SubscriberExt, util::SubscriberInitExt};
use url::Url;

use crate::interface::http::routes::AppState;

pub const DEFAULT_DAEMON_BASE_URL: &str = "http://127.0.0.1:8765";
pub const DAEMON_BASE_URL_ENV: &str = "DAEMON_BASE_URL";
pub const DATABASE_URL_ENV: &str = "DATABASE_URL";
pub const DATABASE_FILE_NAME: &str = "image-saver-daemon.db";

/// Runtime configuration for the HTTP daemon.
#[derive(Debug, Clone)]
pub struct DaemonConfig {
    /// Base URL used to derive the bind address (must be loopback), e.g. `http://127.0.0.1:8765`.
    pub base_url: String,
    /// SQLx database URL, e.g. `sqlite:C:/path/to/db.db`.
    pub database_url: String,
}

impl Default for DaemonConfig {
    fn default() -> Self {
        Self {
            base_url: std::env::var(DAEMON_BASE_URL_ENV)
                .unwrap_or_else(|_| DEFAULT_DAEMON_BASE_URL.to_string()),
            database_url: std::env::var(DATABASE_URL_ENV)
                .unwrap_or_else(|_| default_database_url()),
        }
    }
}

/// Repo root is the parent of the `image-saver-daemon` crate directory.
#[must_use]
pub fn repo_root_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..")
}

/// Shared SQLite + backups directory: `<repo>/database`.
#[must_use]
pub fn database_dir() -> PathBuf {
    repo_root_dir().join("database")
}

/// Default DB file: `<repo>/database/image-saver-daemon.db`.
#[must_use]
pub fn default_database_path() -> PathBuf {
    database_dir().join(DATABASE_FILE_NAME)
}

/// Default backups directory: `<repo>/database/backups`.
#[must_use]
pub fn default_backups_dir() -> PathBuf {
    database_dir().join("backups")
}

/// SQLx URL for [`default_database_path`].
#[must_use]
pub fn default_database_url() -> String {
    let dir = database_dir();
    let _ = std::fs::create_dir_all(&dir);
    let dir = std::fs::canonicalize(&dir).unwrap_or(dir);
    let path = dir.join(DATABASE_FILE_NAME);
    let mut normalized = path.to_string_lossy().replace('\\', "/");
    // `std::fs::canonicalize` on Windows may prefix `\\?\`.
    if let Some(rest) = normalized.strip_prefix("//?/") {
        normalized = rest.to_string();
    }
    format!("sqlite:{normalized}")
}

/// Ensure `<repo>/database` and `<repo>/database/backups` exist.
pub fn ensure_database_layout() -> Result<(), std::io::Error> {
    std::fs::create_dir_all(database_dir())?;
    std::fs::create_dir_all(default_backups_dir())?;
    Ok(())
}

/// Handle to a running daemon. Drop or call [`shutdown`](DaemonHandle::shutdown) to stop serving.
pub struct DaemonHandle {
    address: SocketAddr,
    shutdown_tx: Option<oneshot::Sender<()>>,
    join: Option<JoinHandle<Result<(), std::io::Error>>>,
}

impl DaemonHandle {
    #[must_use]
    pub fn address(&self) -> SocketAddr {
        self.address
    }

    /// Request graceful shutdown and wait for the server task to finish.
    pub async fn shutdown(mut self) {
        if let Some(tx) = self.shutdown_tx.take() {
            let _ = tx.send(());
        }
        if let Some(join) = self.join.take() {
            match join.await {
                Ok(Ok(())) => info!("daemon server stopped"),
                Ok(Err(error)) => warn!(%error, "daemon server stopped with error"),
                Err(error) => warn!(%error, "daemon server task join failed"),
            }
        }
    }
}

impl Drop for DaemonHandle {
    fn drop(&mut self) {
        if let Some(tx) = self.shutdown_tx.take() {
            let _ = tx.send(());
        }
    }
}

/// Load `.env` from the current working directory (best-effort).
pub fn load_env() {
    let _ = dotenvy::from_filename(".env");
}

/// Initialize tracing subscriber. Safe to call once per process.
pub fn init_tracing() {
    let env_filter = EnvFilter::try_from_default_env()
        .unwrap_or_else(|_| EnvFilter::new("image_saver_daemon=info,tower_http=info"));

    let _ = tracing_subscriber::registry()
        .with(env_filter)
        .with(fmt::layer())
        .try_init();
}

/// Bind, migrate, and serve the HTTP API in a background task.
pub async fn start_daemon(config: DaemonConfig) -> Result<DaemonHandle, std::io::Error> {
    // Validate bind config before mutating process-global SQLite pool.
    let address = resolve_bind_address(&config.base_url)?;
    ensure_database_layout()?;

    let sqlite_pool = init_sqlite_pool(&config.database_url).await?;
    infrastructure::sqlite_files::set_pool(sqlite_pool)
        .map_err(|error| invalid_input(format!("failed to set sqlite pool: {error}")))?;

    let app_state = AppState {
        save_directory: Arc::new(RwLock::new(None::<PathBuf>)),
    };
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);
    let app = interface::http::routes::build_router(app_state).layer(cors);
    let listener = TcpListener::bind(address).await?;
    let bound = listener.local_addr().unwrap_or(address);

    let swagger_url = format!("http://{bound}/swagger-ui/");
    let openapi_url = format!("http://{bound}/api-doc/openapi.json");
    info!(%bound, "image-saver-daemon started");
    info!("Swagger API:  {swagger_url}");
    info!("OpenApi schema:  {openapi_url}");

    let (shutdown_tx, shutdown_rx) = oneshot::channel::<()>();
    let join = tokio::spawn(async move {
        axum::serve(listener, app)
            .with_graceful_shutdown(async move {
                let _ = shutdown_rx.await;
                warn!("daemon shutdown signal received");
            })
            .await
    });

    Ok(DaemonHandle {
        address: bound,
        shutdown_tx: Some(shutdown_tx),
        join: Some(join),
    })
}

/// Wait until Ctrl+C (for CLI binary).
pub async fn wait_ctrl_c() {
    if tokio::signal::ctrl_c().await.is_ok() {
        warn!("shutdown signal received");
    }
}

pub fn resolve_bind_address(base_url: &str) -> Result<SocketAddr, std::io::Error> {
    let parsed = Url::parse(base_url)
        .map_err(|error| invalid_input(format!("invalid daemon base URL: {error}")))?;

    let host = parsed
        .host_str()
        .ok_or_else(|| invalid_input("daemon base URL must include host".to_string()))?;
    let ip: IpAddr = host
        .parse()
        .map_err(|_| invalid_input("daemon base URL host must be an IP address".to_string()))?;

    if !ip.is_loopback() {
        return Err(invalid_input(
            "daemon base URL must use loopback address".to_string(),
        ));
    }

    let port = parsed
        .port_or_known_default()
        .ok_or_else(|| invalid_input("daemon base URL must include port".to_string()))?;

    Ok(SocketAddr::new(ip, port))
}

fn invalid_input(message: String) -> std::io::Error {
    std::io::Error::new(std::io::ErrorKind::InvalidInput, message)
}

#[cfg(test)]
mod tests {
    use super::{
        database_dir, default_backups_dir, default_database_path, default_database_url,
        ensure_database_layout, resolve_bind_address, DaemonConfig, DAEMON_BASE_URL_ENV,
        DATABASE_FILE_NAME, DATABASE_URL_ENV, DEFAULT_DAEMON_BASE_URL, load_env, init_tracing,
    };

    #[test]
    fn resolve_bind_address_accepts_ephemeral_port() {
        let addr = resolve_bind_address("http://127.0.0.1:0").expect("ephemeral port");
        assert!(addr.ip().is_loopback());
        assert_eq!(addr.port(), 0);
    }

    #[test]
    fn resolve_bind_address_rejects_non_loopback_ip() {
        let error = resolve_bind_address("http://1.1.1.1:8765").expect_err("must reject");
        assert_eq!(error.kind(), std::io::ErrorKind::InvalidInput);
    }

    #[test]
    fn default_database_paths_point_at_repo_database_dir() {
        let db = default_database_path();
        assert_eq!(
            db.file_name().and_then(|v| v.to_str()),
            Some(DATABASE_FILE_NAME)
        );
        assert!(db
            .parent()
            .is_some_and(|parent| parent.ends_with("database")));
        assert_eq!(
            default_backups_dir()
                .file_name()
                .and_then(|value| value.to_str()),
            Some("backups")
        );
        assert!(default_backups_dir()
            .parent()
            .is_some_and(|parent| parent.ends_with("database")));
        assert!(default_database_url().starts_with("sqlite:"));
        assert!(default_database_url().contains(DATABASE_FILE_NAME));
        assert!(database_dir().ends_with("database"));
        ensure_database_layout().expect("database layout");
        let _ = DAEMON_BASE_URL_ENV;
        let _ = DATABASE_URL_ENV;
        let _ = DaemonConfig::default();
        assert_eq!(DEFAULT_DAEMON_BASE_URL, "http://127.0.0.1:8765");
        load_env();
        init_tracing();
    }
}

async fn init_sqlite_pool(database_url: &str) -> Result<SqlitePool, std::io::Error> {
    info!(database_url = %database_url, "connecting to sqlite database");
    let connect_options = SqliteConnectOptions::from_str(database_url)
        .map_err(|error| invalid_input(format!("invalid database URL: {error}")))?
        .create_if_missing(true);
    let pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(connect_options)
        .await
        .map_err(|error| invalid_input(format!("failed to connect sqlite database: {error}")))?;
    info!("sqlite database connected");

    sqlx::query("PRAGMA journal_mode = WAL;")
        .execute(&pool)
        .await
        .map_err(|error| invalid_input(format!("failed to enable sqlite WAL mode: {error}")))?;
    sqlx::query("PRAGMA busy_timeout = 5000;")
        .execute(&pool)
        .await
        .map_err(|error| invalid_input(format!("failed to set sqlite busy timeout: {error}")))?;

    info!("running sqlite migrations");
    sqlx::migrate!()
        .run(&pool)
        .await
        .map_err(|error| invalid_input(format!("failed to run sqlite migrations: {error}")))?;
    info!("sqlite migrations applied");

    Ok(pool)
}
