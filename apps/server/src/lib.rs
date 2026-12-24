mod diary;
mod error;
pub mod telegram;

use axum::{
    Json, Router,
    extract::{Request, State},
    http::HeaderValue,
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::get,
};
use error::ApiError;
use infrastructure::Database;
use serde::Serialize;
use std::path::PathBuf;
use tower_http::{
    cors::CorsLayer,
    services::{ServeDir, ServeFile},
    trace::TraceLayer,
};

const MAX_BODY_BYTES: usize = 1024 * 1024;

pub fn router(db: Database, assets: Option<PathBuf>, origin: Option<HeaderValue>) -> Router {
    let mut app = diary::routes()
        .merge(telegram::routes())
        .route(
            "/api/v1/health",
            get(|| async { Json(Status { status: "ok" }) }),
        )
        .route("/api/v1/ready", get(ready))
        .route("/api", axum::routing::any(missing))
        .route("/api/{*path}", axum::routing::any(missing))
        .method_not_allowed_fallback(|| async { ApiError::Method })
        .with_state(db);

    app = match assets {
        Some(dir) => app
            .fallback_service(ServeDir::new(&dir).fallback(ServeFile::new(dir.join("index.html")))),
        None => app.fallback(missing),
    };
    app = app.layer(middleware::from_fn(limit_body));
    if let Some(origin) = origin {
        app = app.layer(
            CorsLayer::new()
                .allow_origin(origin)
                .allow_headers([axum::http::header::CONTENT_TYPE])
                .allow_methods([
                    axum::http::Method::GET,
                    axum::http::Method::POST,
                    axum::http::Method::PUT,
                    axum::http::Method::DELETE,
                ]),
        );
    }
    app.layer(TraceLayer::new_for_http())
}

async fn missing() -> ApiError {
    ApiError::Missing
}

async fn limit_body(request: Request, next: Next) -> Response {
    use axum::body::{Body, to_bytes};
    let (parts, body) = request.into_parts();
    match to_bytes(body, MAX_BODY_BYTES).await {
        Ok(bytes) => {
            next.run(Request::from_parts(parts, Body::from(bytes)))
                .await
        }
        Err(_) => ApiError::TooLarge.into_response(),
    }
}

#[derive(Serialize)]
struct Status {
    status: &'static str,
}

async fn ready(State(db): State<Database>) -> Result<Json<Status>, ApiError> {
    db.ping().await?;
    Ok(Json(Status { status: "ready" }))
}
