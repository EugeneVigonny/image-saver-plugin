use image_saver_daemon::{load_env, init_tracing, start_daemon, wait_ctrl_c, DaemonConfig};

#[tokio::main]
async fn main() -> Result<(), std::io::Error> {
    load_env();
    init_tracing();

    let handle = start_daemon(DaemonConfig::default()).await?;
    wait_ctrl_c().await;
    handle.shutdown().await;
    Ok(())
}
