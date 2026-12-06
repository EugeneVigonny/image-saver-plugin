use axum::{
    Router,
    routing::{delete, get},
};

use crate::interface::http::gui::handlers;
use crate::interface::http::routes::AppState;

/// GUI API routes relative to `/gui/v1`.
pub fn router() -> Router<AppState> {
    Router::new()
        .route("/health", get(handlers::health_handler))
        .route("/save-directory", get(handlers::get_save_directory_handler))
        .route("/images/info", get(handlers::images_table_status_handler))
        .route("/images/{id}", delete(handlers::delete_image_by_id_handler))
        .route("/images", get(handlers::images_page_handler))
}
