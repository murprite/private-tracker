mod diary;
mod telegram;
use sqlx::{
    SqlitePool,
    sqlite::{SqliteConnectOptions, SqlitePoolOptions},
};
use std::{path::Path, time::Duration};
pub use telegram::{Bot, BotResult};

#[derive(Debug, thiserror::Error)]
pub enum StorageError {
    #[error("Invalid input")]
    Invalid,
    #[error("Code already used")]
    Duplicate,
    #[error("Missing record")]
    Missing,
    #[error("Stored data error")]
    Json(#[from] serde_json::Error),
    #[error("SQLite operation failed")]
    Database(#[from] sqlx::Error),
    #[error("Migration failed")]
    Migration(#[from] sqlx::migrate::MigrateError),
}

#[derive(Clone)]
pub struct Database(SqlitePool);

impl Database {
    pub async fn open(path: &Path) -> Result<Self, StorageError> {
        let options = SqliteConnectOptions::new()
            .filename(path)
            .create_if_missing(true);
        let pool = SqlitePoolOptions::new()
            .acquire_timeout(Duration::from_secs(3))
            .connect_with(options)
            .await?;
        sqlx::migrate!("../../migrations").run(&pool).await?;
        Ok(Self(pool))
    }

    pub async fn ping(&self) -> Result<(), StorageError> {
        sqlx::query("SELECT 1").execute(&self.0).await?;
        Ok(())
    }

    pub async fn close(&self) {
        self.0.close().await;
    }
}
