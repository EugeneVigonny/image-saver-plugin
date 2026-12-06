use axum::{
    Router,
    routing::{get, post},
};

use crate::interface::http::client::handlers;
use crate::interface::http::routes::AppState;

/// Client API routes relative to `/client/v1` (and legacy `/v1` nest).
pub fn router() -> Router<AppState> {
    Router::new()
        .route("/health", get(handlers::health_handler))
        .route("/images/exists", get(handlers::image_exists_handler))
        .route("/images/find", get(handlers::find_image_by_name_handler))
        .route("/images/{id}", get(handlers::get_image_by_id_handler))
        .route("/images/find-batch", post(handlers::find_images_batch_handler))
        .route("/images/info", get(handlers::images_table_status_handler))
        .route(
            "/images",
            get(handlers::images_page_handler).post(handlers::save_image_handler),
        )
        .route(
            "/save-directory",
            get(handlers::get_save_directory_handler).put(handlers::set_save_directory_handler),
        )
}
