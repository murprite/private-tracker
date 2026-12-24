use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde::Serialize;

#[derive(Debug, thiserror::Error)]
pub enum ApiError {
    #[error("Invalid input")]
    Invalid,
    #[error("Telegram unavailable")]
    Telegram,
    #[error("Duplicate product code")]
    Duplicate,
    #[error("Route not found")]
    Missing,
    #[error("Method not allowed")]
    Method,
    #[error("Request body too large")]
    TooLarge,
    #[error("Service unavailable")]
    Unavailable(infrastructure::StorageError),
}

#[derive(Serialize)]
struct ErrorBody {
    code: &'static str,
    message: String,
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let (status, code) = match &self {
            Self::Telegram => (StatusCode::BAD_GATEWAY, "telegram_unavailable"),
            Self::Invalid => (StatusCode::BAD_REQUEST, "invalid_input"),
            Self::Duplicate => (StatusCode::CONFLICT, "duplicate_code"),
            Self::Missing => (StatusCode::NOT_FOUND, "not_found"),
            Self::Method => (StatusCode::METHOD_NOT_ALLOWED, "method_not_allowed"),
            Self::TooLarge => (StatusCode::PAYLOAD_TOO_LARGE, "payload_too_large"),
            Self::Unavailable(error) => {
                tracing::warn!(?error, "Storage operation failed");
                (StatusCode::SERVICE_UNAVAILABLE, "unavailable")
            }
        };
        (
            status,
            Json(ErrorBody {
                code,
                message: self.to_string(),
            }),
        )
            .into_response()
    }
}

impl From<axum::extract::rejection::JsonRejection> for ApiError {
    fn from(_: axum::extract::rejection::JsonRejection) -> Self {
        Self::Invalid
    }
}
impl From<infrastructure::StorageError> for ApiError {
    fn from(error: infrastructure::StorageError) -> Self {
        use infrastructure::StorageError;
        match error {
            StorageError::Invalid => Self::Invalid,
            StorageError::Missing => Self::Missing,
            StorageError::Duplicate => Self::Duplicate,
            other => Self::Unavailable(other),
        }
    }
}
