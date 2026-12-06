use axum::{Json, http::StatusCode};

use crate::application::dto::ErrorResponse;

pub fn bad_request(
    code: &str,
    message: impl Into<String>,
) -> (StatusCode, Json<serde_json::Value>) {
    let response = ErrorResponse::new(code, message);
    (StatusCode::BAD_REQUEST, Json(serde_json::json!(response)))
}

pub fn not_found(code: &str, message: impl Into<String>) -> (StatusCode, Json<serde_json::Value>) {
    let response = ErrorResponse::new(code, message);
    (StatusCode::NOT_FOUND, Json(serde_json::json!(response)))
}

pub fn payload_too_large(message: impl Into<String>) -> (StatusCode, Json<serde_json::Value>) {
    let response = ErrorResponse::new("E_PAYLOAD_TOO_LARGE", message);
    (
        StatusCode::PAYLOAD_TOO_LARGE,
        Json(serde_json::json!(response)),
    )
}

pub fn internal_io(message: impl Into<String>) -> (StatusCode, Json<serde_json::Value>) {
    let response = ErrorResponse::new("E_IO", message);
    (
        StatusCode::INTERNAL_SERVER_ERROR,
        Json(serde_json::json!(response)),
    )
}

pub fn unsupported_media(message: impl Into<String>) -> (StatusCode, Json<serde_json::Value>) {
    let response = ErrorResponse::new("E_UNSUPPORTED_MEDIA", message);
    (
        StatusCode::UNSUPPORTED_MEDIA_TYPE,
        Json(serde_json::json!(response)),
    )
}

pub fn image_decode(message: impl Into<String>) -> (StatusCode, Json<serde_json::Value>) {
    let response = ErrorResponse::new("E_IMAGE_DECODE", message);
    (
        StatusCode::INTERNAL_SERVER_ERROR,
        Json(serde_json::json!(response)),
    )
}

#[cfg(test)]
mod tests {
    use axum::http::StatusCode;

    use super::{
        bad_request, image_decode, internal_io, not_found, payload_too_large, unsupported_media,
    };

    fn code_of(body: &serde_json::Value) -> &str {
        body.get("code")
            .and_then(serde_json::Value::as_str)
            .expect("code")
    }

    #[test]
    fn bad_request_uses_400_and_custom_code() {
        let (status, body) = bad_request("E_INVALID_INPUT", "bad");
        assert_eq!(status, StatusCode::BAD_REQUEST);
        assert_eq!(code_of(&body.0), "E_INVALID_INPUT");
    }

    #[test]
    fn not_found_uses_404() {
        let (status, body) = not_found("E_NOT_FOUND", "missing");
        assert_eq!(status, StatusCode::NOT_FOUND);
        assert_eq!(code_of(&body.0), "E_NOT_FOUND");
    }

    #[test]
    fn payload_too_large_uses_413() {
        let (status, body) = payload_too_large("too big");
        assert_eq!(status, StatusCode::PAYLOAD_TOO_LARGE);
        assert_eq!(code_of(&body.0), "E_PAYLOAD_TOO_LARGE");
    }

    #[test]
    fn internal_io_uses_500_and_e_io() {
        let (status, body) = internal_io("disk");
        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(code_of(&body.0), "E_IO");
    }

    #[test]
    fn unsupported_media_uses_415() {
        let (status, body) = unsupported_media("webp");
        assert_eq!(status, StatusCode::UNSUPPORTED_MEDIA_TYPE);
        assert_eq!(code_of(&body.0), "E_UNSUPPORTED_MEDIA");
    }

    #[test]
    fn image_decode_uses_500_and_decode_code() {
        let (status, body) = image_decode("corrupt");
        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(code_of(&body.0), "E_IMAGE_DECODE");
    }
}
