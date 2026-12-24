use super::{Database, StorageError};
use domain::Nutrition;
use domain::{Change, Day, Entry, Product, Settings, Warning, valid_day};
use sqlx::SqliteConnection;
use std::collections::BTreeMap;

type Result<T> = std::result::Result<T, StorageError>;

async fn settings(conn: &mut SqliteConnection) -> Result<Settings> {
    let row: Option<String> = sqlx::query_scalar("SELECT settings FROM preferences WHERE id=1")
        .fetch_optional(conn)
        .await?;
    let mut value: Settings = row
        .map(|s| serde_json::from_str(&s))
        .transpose()?
        .unwrap_or_default();
    value.limits = value.limits.rounded_up();
    Ok(value)
}

async fn entries(conn: &mut SqliteConnection, day: &str) -> Result<Vec<Entry>> {
    if !valid_day(day) {
        return Err(StorageError::Invalid);
    }
    let rows: Vec<(i64, String, Option<String>)> = sqlx::query_as(
        "SELECT d.id,d.snapshot,json_extract(p.details, '$.preview')
        FROM diary d LEFT JOIN products p ON p.id=json_extract(d.snapshot,'$.product.id')
        WHERE d.day=? ORDER BY d.id DESC",
    )
    .bind(day)
    .fetch_all(conn)
    .await?;
    rows.into_iter()
        .map(|(id, json, preview)| {
            let mut entry: Entry = serde_json::from_str(&json)?;
            entry.id = Some(id);
            entry.product.preview = preview;
            Ok(entry)
        })
        .collect()
}

fn require_row(rows: u64) -> Result<()> {
    if rows == 0 {
        return Err(StorageError::Missing);
    }
    Ok(())
}

impl Database {
    pub async fn products(&self) -> Result<Vec<Product>> {
        let rows: Vec<(i64, String)> =
            sqlx::query_as("SELECT id,details FROM products ORDER BY id DESC")
                .fetch_all(&self.0)
                .await?;
        rows.into_iter()
            .map(|(id, json)| {
                let mut product: Product = serde_json::from_str(&json)?;
                product.id = Some(id);
                Ok(product)
            })
            .collect()
    }

    pub async fn save_product(&self, mut product: Product) -> Result<Product> {
        product.name = product.name.trim().to_owned();
        product.code = product.code.trim().to_owned();
        if !product.valid() {
            return Err(StorageError::Invalid);
        }
        let code = (!product.code.is_empty()).then_some(&product.code);
        let details = serde_json::to_string(&product)?;
        let result = if let Some(id) = product.id {
            sqlx::query("UPDATE products SET code=?,details=? WHERE id=?")
                .bind(code)
                .bind(details)
                .bind(id)
                .execute(&self.0)
                .await
        } else {
            sqlx::query("INSERT INTO products(code,details) VALUES(?,?)")
                .bind(code)
                .bind(details)
                .execute(&self.0)
                .await
        };
        let saved = result.map_err(|err| match &err {
            sqlx::Error::Database(db) if db.is_unique_violation() => StorageError::Duplicate,
            _ => StorageError::Database(err),
        })?;
        require_row(saved.rows_affected())?;
        product.id.get_or_insert(saved.last_insert_rowid());
        Ok(product)
    }

    pub async fn settings(&self) -> Result<Settings> {
        settings(&mut *self.0.acquire().await?).await
    }

    pub async fn save_settings(&self, mut value: Settings) -> Result<Settings> {
        if !value.limits.valid() {
            return Err(StorageError::Invalid);
        }
        value.limits = value.limits.rounded_up();
        sqlx::query("INSERT INTO preferences(id,settings) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET settings=excluded.settings")
 .bind(serde_json::to_string(&value)?).execute(&self.0).await?;
        Ok(value)
    }

    /// Only include recorded dates, so missing days stay distinct from zero intake.
    pub async fn month(&self, month: &str) -> Result<BTreeMap<String, Nutrition>> {
        if month.len() != 7 || !valid_day(&format!("{month}-01")) {
            return Err(StorageError::Invalid);
        }
        let rows: Vec<(String, String)> =
            sqlx::query_as("SELECT day,snapshot FROM diary WHERE day BETWEEN ? AND ?")
                .bind(format!("{month}-01"))
                .bind(format!("{month}-31"))
                .fetch_all(&self.0)
                .await?;
        let mut totals = BTreeMap::<String, Nutrition>::new();
        for (day, json) in rows {
            let entry: Entry = serde_json::from_str(&json)?;
            let total = totals.entry(day).or_default();
            *total = *total + entry.nutrition();
        }
        Ok(totals)
    }

    pub async fn day(&self, day: &str) -> Result<Day> {
        Ok(Day::new(entries(&mut *self.0.acquire().await?, day).await?))
    }

    /// Read limits and the current day under the same write lock as the update.
    pub async fn save_entry(&self, day: &str, mut change: Change) -> Result<Option<Warning>> {
        let mut tx = self.0.begin_with("BEGIN IMMEDIATE").await?;
        let warning = Self::write_entry(&mut tx, day, &mut change).await?;
        tx.commit().await?;
        Ok(warning)
    }

    pub(super) async fn write_entry(
        tx: &mut SqliteConnection,
        day: &str,
        change: &mut Change,
    ) -> Result<Option<Warning>> {
        // Keep historical nutrition, but always show the current catalog image.
        change.entry.product.preview = None;
        let entry = &change.entry;
        if !entry.valid() {
            return Err(StorageError::Invalid);
        }
        let current = entries(tx, day).await?;
        let limits = settings(tx).await?.limits;
        if let Some(warning) = application::pending_warning(&current, change, limits) {
            return Ok(Some(warning));
        }
        let snapshot = serde_json::to_string(entry)?;
        if let Some(id) = entry.id {
            let result = sqlx::query("UPDATE diary SET snapshot=? WHERE id=? AND day=?")
                .bind(snapshot)
                .bind(id)
                .bind(day)
                .execute(tx)
                .await?;
            require_row(result.rows_affected())?;
        } else {
            sqlx::query("INSERT INTO diary(day,snapshot) VALUES(?,?)")
                .bind(day)
                .bind(snapshot)
                .execute(tx)
                .await?;
        }
        Ok(None)
    }

    pub async fn delete_entry(&self, day: &str, id: i64) -> Result<()> {
        let result = sqlx::query("DELETE FROM diary WHERE day=? AND id=?")
            .bind(day)
            .bind(id)
            .execute(&self.0)
            .await?;
        require_row(result.rows_affected())
    }
}
