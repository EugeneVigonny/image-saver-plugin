use axum::{
    Json,
    extract::{Path, Query, State},
    http::StatusCode,
};

use crate::application::commands::delete_image::{DeleteImageError, delete_image};
use crate::application::dto::{
    DeleteImageByIdResponse, ErrorResponse, GetSaveDirectoryResponse, ImagesPageResponse,
    ImagesTableStatusResponse,
};
use crate::application::queries::health::HealthResponse;
use crate::infrastructure::sqlite_files;
use crate::interface::http::client::handlers as client_handlers;
use crate::interface::http::routes::AppState;
use crate::interface::http::types::ImagesPageQuery;
use crate::interface::http::{error_mapper};

#[utoipa::path(
    get,
    path = "/gui/v1/health",
    tag = "gui",
    responses(
        (status = 200, description = "Daemon health status", body = HealthResponse)
    )
)]
pub async fn health_handler() -> Json<HealthResponse> {
    client_handlers::health_handler().await
}

#[utoipa::path(
    get,
    path = "/gui/v1/save-directory",
    tag = "gui",
    responses(
        (status = 200, description = "Current save directory", body = GetSaveDirectoryResponse),
        (status = 400, description = "Directory not configured", body = ErrorResponse)
    )
)]
pub async fn get_save_directory_handler(
    state: State<AppState>,
) -> (StatusCode, Json<serde_json::Value>) {
    client_handlers::get_save_directory_handler(state).await
}

#[utoipa::path(
    get,
    path = "/gui/v1/images",
    tag = "gui",
    params(ImagesPageQuery),
    responses(
        (status = 200, description = "Paged images list ordered from latest to oldest", body = ImagesPageResponse),
        (status = 400, description = "Invalid pagination params", body = ErrorResponse),
        (status = 500, description = "I/O error", body = ErrorResponse)
    )
)]
pub async fn images_page_handler(
    query: Query<ImagesPageQuery>,
) -> (StatusCode, Json<serde_json::Value>) {
    client_handlers::images_page_handler(query).await
}

#[utoipa::path(
    get,
    path = "/gui/v1/images/info",
    tag = "gui",
    responses(
        (status = 200, description = "Images table status", body = ImagesTableStatusResponse),
        (status = 500, description = "I/O error", body = ErrorResponse)
    )
)]
pub async fn images_table_status_handler() -> (StatusCode, Json<serde_json::Value>) {
    client_handlers::images_table_status_handler().await
}

#[utoipa::path(
    delete,
    path = "/gui/v1/images/{id}",
    tag = "gui",
    params(
        ("id" = i64, Path, description = "Image record id")
    ),
    responses(
        (status = 200, description = "File on disk and DB row deleted", body = DeleteImageByIdResponse),
        (status = 404, description = "Record not found", body = ErrorResponse),
        (status = 500, description = "I/O error", body = ErrorResponse)
    )
)]
pub async fn delete_image_by_id_handler(
    Path(id): Path<i64>,
) -> (StatusCode, Json<serde_json::Value>) {
    let Some(pool) = sqlite_files::pool() else {
        return error_mapper::internal_io("sqlite pool is not initialized");
    };

    match delete_image(pool, id).await {
        Ok(deleted_id) => {
            let response = DeleteImageByIdResponse {
                ok: true,
                deleted_id,
            };
            (StatusCode::OK, Json(serde_json::json!(response)))
        }
        Err(DeleteImageError::NotFound) => {
            error_mapper::not_found("E_NOT_FOUND", format!("image id {id} not found"))
        }
        Err(DeleteImageError::Io(message)) => error_mapper::internal_io(message),
    }
}
