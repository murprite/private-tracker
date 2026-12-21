use crate::error::ApiError;
use axum::{
    Json, Router,
    extract::{Path, State, rejection::JsonRejection},
    routing::{delete, get},
};
use domain::Nutrition;
use domain::{Change, Day, Product, Settings, Warning};
use infrastructure::Database;
use std::collections::BTreeMap;

type Input<T> = Result<Json<T>, JsonRejection>;
type Output<T> = Result<Json<T>, ApiError>;

pub fn routes() -> Router<Database> {
    Router::new()
        .route("/api/v1/statistics/{month}", get(month))
        .route("/api/v1/products", get(products).put(save_product))
        .route("/api/v1/settings", get(settings).put(save_settings))
        .route("/api/v1/diary/{day}", get(day).post(save_entry))
        .route("/api/v1/diary/{day}/{id}", delete(delete_entry))
}

async fn products(State(db): State<Database>) -> Output<Vec<Product>> {
    Ok(Json(db.products().await?))
}
async fn save_product(State(db): State<Database>, input: Input<Product>) -> Output<Product> {
    Ok(Json(db.save_product(input?.0).await?))
}
async fn settings(State(db): State<Database>) -> Output<Settings> {
    Ok(Json(db.settings().await?))
}
async fn save_settings(State(db): State<Database>, input: Input<Settings>) -> Output<Settings> {
    Ok(Json(db.save_settings(input?.0).await?))
}
async fn day(State(db): State<Database>, Path(day): Path<String>) -> Output<Day> {
    Ok(Json(db.day(&day).await?))
}
async fn save_entry(
    State(db): State<Database>,
    Path(day): Path<String>,
    input: Input<Change>,
) -> Output<Option<Warning>> {
    Ok(Json(db.save_entry(&day, input?.0).await?))
}
async fn delete_entry(
    State(db): State<Database>,
    Path((day, id)): Path<(String, String)>,
) -> Output<()> {
    db.delete_entry(&day, id.parse().map_err(|_| ApiError::Invalid)?)
        .await?;
    Ok(Json(()))
}

async fn month(
    State(db): State<Database>,
    Path(month): Path<String>,
) -> Output<BTreeMap<String, Nutrition>> {
    Ok(Json(db.month(&month).await?))
}
