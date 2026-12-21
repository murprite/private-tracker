use axum::{
    Router,
    body::{Body, to_bytes},
    http::Request,
};
use infrastructure::Database;
use serde_json::{Value, json};
use tower::ServiceExt;

async fn call(app: &Router, method: &str, path: &str, body: Body) -> (u16, Value) {
    let request = Request::builder()
        .method(method)
        .uri(path)
        .body(body)
        .unwrap();
    let response = app.clone().oneshot(request).await.unwrap();
    let status = response.status().as_u16();
    let bytes = to_bytes(response.into_body(), 4096).await.unwrap();
    (status, serde_json::from_slice(&bytes).unwrap())
}

#[tokio::test]
async fn readiness_tracks_storage_independently_of_liveness() {
    let dir = tempfile::tempdir().unwrap();
    let file = dir.path().join("test.sqlite");
    let db = Database::open(&file).await.unwrap();
    assert!(file.is_file());
    let app = server::router(db.clone(), None, None);
    assert_eq!(
        call(&app, "GET", "/api/v1/ready", Body::empty()).await,
        (200, json!({"status":"ready"}))
    );
    db.close().await;
    assert_eq!(
        call(&app, "GET", "/api/v1/ready", Body::empty()).await,
        (
            503,
            json!({"code":"unavailable","message":"Service unavailable"})
        )
    );
    assert_eq!(
        call(&app, "GET", "/api/v1/health", Body::empty()).await,
        (200, json!({"status":"ok"}))
    );
    Database::open(&file).await.unwrap().close().await;
}

#[tokio::test]
async fn spa_fallback_preserves_api_errors() {
    let dir = tempfile::tempdir().unwrap();
    let db = Database::open(&dir.path().join("test.sqlite"))
        .await
        .unwrap();
    let assets = dir.path().join("web");
    std::fs::create_dir(&assets).unwrap();
    std::fs::write(assets.join("index.html"), "app").unwrap();
    let app = server::router(db.clone(), Some(assets), None);
    for (method, path, size, status, code) in [
        ("GET", "/api/v2/missing", 0, 404, "not_found"),
        ("POST", "/api/v1/health", 0, 405, "method_not_allowed"),
        ("GET", "/api/v1/ready", 1048577, 413, "payload_too_large"),
    ] {
        let (actual, error) = call(&app, method, path, Body::from(vec![0; size])).await;
        assert_eq!(actual, status);
        assert_eq!(error["code"], code);
    }
    let response = app
        .oneshot(
            Request::builder()
                .uri("/diary")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(response.status(), 200);
    assert_eq!(to_bytes(response.into_body(), 16).await.unwrap(), "app");
    db.close().await;
}
