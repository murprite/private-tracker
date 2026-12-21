use axum::{
    Router,
    body::{Body, to_bytes},
    http::Request,
};
use infrastructure::Database;
use serde_json::{Value, json};
use tower::ServiceExt;

async fn request(app: &Router, method: &str, path: &str, data: Value, status: u16) -> Value {
    let request = Request::builder()
        .method(method)
        .uri(format!("/api/v1/{path}"))
        .header("content-type", "application/json")
        .body(Body::from(data.to_string()))
        .unwrap();
    let response = app.clone().oneshot(request).await.unwrap();
    assert_eq!(response.status(), status);
    serde_json::from_slice(&to_bytes(response.into_body(), 16384).await.unwrap()).unwrap()
}

fn product() -> Value {
    json!({"name":"Milk","code":"0123456","mode":"manual","basis":250,"nutrition":{"kcal":150,"protein":10,"fat":4,"carbs":6}})
}

#[tokio::test]
async fn limits_are_checked_before_writes_and_history_is_independent() {
    let dir = tempfile::tempdir().unwrap();
    let file = dir.path().join("test.sqlite");
    let db = Database::open(&file).await.unwrap();
    let app = server::router(db.clone(), None, None);
    let day = "diary/2026-02-28";
    let mut item = request(&app, "PUT", "products", product(), 200).await;
    request(&app, "PUT", "products", product(), 409).await;
    let settings = json!({"mode":"unit","limits":{"kcal":0,"protein":5,"fat":0,"carbs":0}});
    request(&app, "PUT", "settings", settings.clone(), 200).await;
    let mut change = json!({"entry":{"product":item,"quantity":125,"time":"09:15"}});
    assert!(
        request(&app, "POST", day, change.clone(), 200)
            .await
            .is_null()
    );
    let warning = request(&app, "POST", day, change.clone(), 200).await;
    assert_eq!(warning["total"]["protein"], 10.0);
    let state = request(&app, "GET", day, Value::Null, 200).await;
    assert_eq!(state["entries"].as_array().unwrap().len(), 1);
    change["confirmed"] = warning;
    change["entry"]["quantity"] = json!(250);
    let updated = request(&app, "POST", day, change.clone(), 200).await;
    assert_eq!(updated["total"]["protein"], 15.0);
    change["confirmed"] = updated;
    assert!(request(&app, "POST", day, change, 200).await.is_null());
    item["nutrition"]["protein"] = json!(40);
    item["preview"] = json!("data:image/jpeg;base64,/9j/2Q==");
    request(&app, "PUT", "products", item, 200).await;
    db.close().await;
    let db = Database::open(&file).await.unwrap();
    let app = server::router(db.clone(), None, None);
    assert_eq!(
        request(&app, "GET", "settings", Value::Null, 200).await["mode"],
        "unit"
    );
    let state = request(&app, "GET", day, Value::Null, 200).await;
    assert_eq!(state["entries"][0]["time"], "09:15");
    assert_eq!(
        state["entries"][0]["product"]["preview"],
        "data:image/jpeg;base64,/9j/2Q=="
    );
    assert_eq!(state["total"]["protein"], 15.0);
    let id = &state["entries"][0]["id"];
    request(&app, "DELETE", &format!("{day}/{id}"), Value::Null, 200).await;
    let mut entry = state["entries"][1].clone();
    entry["quantity"] = json!(100);
    assert!(
        request(&app, "POST", day, json!({"entry":entry}), 200)
            .await
            .is_null()
    );
    assert_eq!(
        request(&app, "GET", day, Value::Null, 200).await["total"]["protein"],
        4.0
    );
    db.close().await;
}

#[tokio::test]
async fn rejects_bad_dates_and_portions() {
    let dir = tempfile::tempdir().unwrap();
    let db = Database::open(&dir.path().join("test.sqlite"))
        .await
        .unwrap();
    let app = server::router(db.clone(), None, None);
    request(&app, "GET", "diary/2025-02-29", Value::Null, 400).await;
    request(
        &app,
        "POST",
        "diary/2026-01-01",
        json!({"entry":{"product":product(),"quantity":-1}}),
        400,
    )
    .await;
    request(
        &app,
        "POST",
        "diary/2026-01-01",
        json!({"entry":{"product":product(),"quantity":1,"time":"25:30"}}),
        400,
    )
    .await;
    let mut external = product();
    external["preview"] = json!("https://example.org/photo.jpg");
    request(&app, "PUT", "products", external, 400).await;
    let mut invalid = product();
    invalid["mode"] = json!("unit");
    request(&app, "PUT", "products", invalid, 400).await;
    db.close().await;
}

#[tokio::test]
async fn rounds_portions_up_before_checking_daily_limits() {
    let dir = tempfile::tempdir().unwrap();
    let db = Database::open(&dir.path().join("test.sqlite"))
        .await
        .unwrap();
    let app = server::router(db.clone(), None, None);
    let day = "diary/2026-03-01";
    let settings = json!({"mode":"hundred","limits":{"kcal":0,"protein":0.19,"fat":0,"carbs":0}});
    let saved = request(&app, "PUT", "settings", settings, 200).await;
    assert_eq!(saved["limits"]["protein"], 0.2);
    let item = json!({"name":"A","code":"","mode":"hundred","basis":100,"nutrition":{"kcal":22.01,"protein":0.21,"fat":0.6,"carbs":0.001}});
    let change = json!({"entry":{"product":item,"quantity":50}});
    assert!(
        request(&app, "POST", day, change.clone(), 200)
            .await
            .is_null()
    );
    let state = request(&app, "GET", day, Value::Null, 200).await;
    assert_eq!(
        state["total"],
        json!({"kcal":11.1,"protein":0.2,"fat":0.3,"carbs":0.1})
    );
    let warning = request(&app, "POST", day, change, 200).await;
    assert_eq!(warning["total"]["protein"], 0.4);
    db.close().await;
}

#[tokio::test]
async fn monthly_stats_group_portions_and_skip_unrecorded_dates() {
    let dir = tempfile::tempdir().unwrap();
    let db = Database::open(&dir.path().join("test.sqlite"))
        .await
        .unwrap();
    let app = server::router(db.clone(), None, None);
    for date in [
        "2024-01-31",
        "2024-02-01",
        "2024-02-01",
        "2024-02-29",
        "2024-03-01",
    ] {
        let body = json!({"entry":{"product":product(),"quantity":1}});
        request(&app, "POST", &format!("diary/{date}"), body, 200).await;
    }
    let month = request(&app, "GET", "statistics/2024-02", Value::Null, 200).await;
    assert_eq!(month.as_object().unwrap().len(), 2);
    assert_eq!(month["2024-02-01"]["protein"], 0.2);
    assert_eq!(month["2024-02-29"]["kcal"], 0.6);
    request(&app, "GET", "statistics/2024-13", Value::Null, 400).await;
    db.close().await;
}
