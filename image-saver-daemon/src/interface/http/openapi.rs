use utoipa::OpenApi;

use crate::application::dto::{
    DeleteImageByIdResponse, ErrorResponse, FindBatchRequest, FindBatchResponse,
    FindImageByNameResponse, GetImageByIdResponse, GetSaveDirectoryResponse, ImageExistsResponse,
    ImagesPageResponse, ImagesTableStatusResponse, SaveImageResponse, SetSaveDirectoryRequest,
    SetSaveDirectoryResponse, StoredFileRecord, UploadMeta, UploadOptions,
};
use crate::application::queries::health::HealthResponse;
use crate::interface::http::client::handlers as client_handlers;
use crate::interface::http::gui::handlers as gui_handlers;
use crate::interface::http::types::SaveImageMultipartRequest;

#[derive(OpenApi)]
#[openapi(
    paths(
        client_handlers::health_handler,
        client_handlers::set_save_directory_handler,
        client_handlers::get_save_directory_handler,
        client_handlers::image_exists_handler,
        client_handlers::find_image_by_name_handler,
        client_handlers::find_images_batch_handler,
        client_handlers::get_image_by_id_handler,
        client_handlers::images_page_handler,
        client_handlers::images_table_status_handler,
        client_handlers::save_image_handler,
        gui_handlers::health_handler,
        gui_handlers::get_save_directory_handler,
        gui_handlers::images_page_handler,
        gui_handlers::images_table_status_handler,
        gui_handlers::delete_image_by_id_handler
    ),
    components(
        schemas(
            HealthResponse,
            SetSaveDirectoryRequest,
            SetSaveDirectoryResponse,
            GetSaveDirectoryResponse,
            ImageExistsResponse,
            FindImageByNameResponse,
            FindBatchRequest,
            FindBatchResponse,
            UploadMeta,
            UploadOptions,
            SaveImageResponse,
            StoredFileRecord,
            GetImageByIdResponse,
            DeleteImageByIdResponse,
            ImagesPageResponse,
            ImagesTableStatusResponse,
            ErrorResponse,
            SaveImageMultipartRequest
        )
    ),
    tags(
        (name = "client", description = "Browser extension / client HTTP API (/client/v1)"),
        (name = "gui", description = "Desktop GUI HTTP API (/gui/v1)")
    )
)]
pub struct ApiDoc;
