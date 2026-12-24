use super::{Database, StorageError};
use domain::{Change, Entry, Product, Warning};

pub enum BotResult {
    Stale,
    Processed,
    Added(Entry),
    Limit(Warning),
}

#[derive(sqlx::FromRow)]
pub struct Bot {
    pub session: String,
    pub token: String,
    pub username: String,
    pub chat: Option<i64>,
    pub pending: Option<String>,
    pub pending_quantity: Option<f64>,
    pub confirmation: Option<String>,
    pub next_update: i64,
    pub issue: Option<String>,
}

impl Database {
    pub async fn bot(&self) -> Result<Option<Bot>, StorageError> {
        Ok(sqlx::query_as("SELECT * FROM telegram WHERE id=1")
            .fetch_optional(&self.0)
            .await?)
    }

    pub async fn configure_bot(
        &self,
        token: &str,
        username: &str,
        session: &str,
    ) -> Result<(), StorageError> {
        sqlx::query("INSERT OR REPLACE INTO telegram(id,token,username,session) VALUES(1,?,?,?)")
            .bind(token)
            .bind(username)
            .bind(session)
            .execute(&self.0)
            .await?;
        Ok(())
    }

    pub async fn disconnect_bot(&self) -> Result<(), StorageError> {
        sqlx::query("DELETE FROM telegram").execute(&self.0).await?;
        Ok(())
    }

    pub async fn bot_issue(&self, session: &str, issue: Option<&str>) -> Result<(), StorageError> {
        sqlx::query("UPDATE telegram SET issue=? WHERE session=?")
            .bind(issue)
            .bind(session)
            .execute(&self.0)
            .await?;
        Ok(())
    }

    pub async fn product_by_code(&self, code: &str) -> Result<Option<Product>, StorageError> {
        let row: Option<(i64, String)> =
            sqlx::query_as("SELECT id,details FROM products WHERE code=?")
                .bind(code)
                .fetch_optional(&self.0)
                .await?;
        row.map(|(id, json)| {
            let mut product: Product = serde_json::from_str(&json)?;
            product.id = Some(id);
            Ok(product)
        })
        .transpose()
    }

    // The update cursor, catalog and diary must commit together to prevent duplicate portions.
    pub async fn advance_bot(
        &self,
        bot: &Bot,
        next: i64,
        day: &str,
        change: Option<Change>,
    ) -> Result<BotResult, StorageError> {
        let mut tx = self.0.begin().await?;
        let updated = sqlx::query(
            "UPDATE telegram SET chat=?,pending=?,pending_quantity=?,confirmation=?,next_update=? WHERE session=? AND next_update=?",
        )
        .bind(bot.chat)
        .bind(&bot.pending)
        .bind(bot.pending_quantity)
        .bind(&bot.confirmation)
        .bind(next)
        .bind(&bot.session)
        .bind(bot.next_update)
        .execute(&mut *tx)
        .await?;
        if updated.rows_affected() == 0 {
            return Ok(BotResult::Stale);
        }
        let mut result = BotResult::Processed;
        if let Some(mut change) = change {
            let product = &mut change.entry.product;
            product.preview = None;
            if !product.valid() || product.code.is_empty() || change.entry.id.is_some() {
                return Err(StorageError::Invalid);
            }
            if product.id.is_none() {
                sqlx::query(
                    "INSERT INTO products(code,details) VALUES(?,?) ON CONFLICT(code) DO NOTHING",
                )
                .bind(&product.code)
                .bind(serde_json::to_string(product)?)
                .execute(&mut *tx)
                .await?;
                let (id, details): (i64, String) =
                    sqlx::query_as("SELECT id,details FROM products WHERE code=?")
                        .bind(&product.code)
                        .fetch_one(&mut *tx)
                        .await?;
                *product = serde_json::from_str(&details)?;
                product.id = Some(id);
            }
            if let Some(warning) = Self::write_entry(&mut tx, day, &mut change).await? {
                let confirmation = serde_json::to_string(&(day, &change.entry, &warning))?;
                sqlx::query("UPDATE telegram SET confirmation=? WHERE id=1")
                    .bind(confirmation)
                    .execute(&mut *tx)
                    .await?;
                result = BotResult::Limit(warning);
            } else {
                result = BotResult::Added(change.entry);
            }
        }
        tx.commit().await?;
        Ok(result)
    }
}
