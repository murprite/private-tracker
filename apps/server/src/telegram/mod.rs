mod api;
mod conversation;
mod scan;

use crate::error::ApiError;
use api::{Identity, Update, call};
use axum::{Json, Router, extract::State, routing::get};
use infrastructure::{Bot, Database, StorageError};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::time::Duration;
use tokio::time::sleep;

pub fn routes() -> Router<Database> {
    Router::new().route(
        "/api/v1/telegram",
        get(status).put(connect).delete(disconnect),
    )
}

#[derive(Serialize, Default)]
struct Status {
    username: Option<String>,
    pairing: Option<String>,
    issue: Option<String>,
}
#[derive(Deserialize)]
struct Connect {
    token: String,
}

async fn status(State(db): State<Database>) -> Result<Json<Status>, ApiError> {
    Ok(Json(match db.bot().await? {
        Some(bot) => Status {
            username: Some(bot.username),
            pairing: bot.chat.is_none().then_some(bot.session),
            issue: bot.issue,
        },
        None => Status::default(),
    }))
}

async fn connect(
    State(db): State<Database>,
    Json(input): Json<Connect>,
) -> Result<Json<Status>, ApiError> {
    let token = input.token.trim();
    let (id, secret) = token.split_once(':').ok_or(ApiError::Invalid)?;
    if id.is_empty()
        || !id.bytes().all(|b| b.is_ascii_digit())
        || !(20..=128).contains(&secret.len())
        || !secret
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_'))
    {
        return Err(ApiError::Invalid);
    }
    let client = api::client().map_err(|_| ApiError::Telegram)?;
    let me: Identity = call(&client, token, "getMe", json!({}))
        .await
        .map_err(|e| {
            if e == "token" {
                ApiError::Invalid
            } else {
                ApiError::Telegram
            }
        })?;
    let session = uuid::Uuid::new_v4().simple().to_string();
    db.configure_bot(token, &me.username, &session).await?;
    status(State(db)).await
}

async fn disconnect(State(db): State<Database>) -> Result<Json<Status>, ApiError> {
    db.disconnect_bot().await?;
    Ok(Json(Status::default()))
}

pub async fn run(db: Database) {
    let Ok(client) = api::client() else {
        tracing::error!("Telegram client unavailable");
        return;
    };
    loop {
        match db.bot().await {
            Ok(Some(bot)) => {
                if poll(&client, &db, bot).await.is_err() {
                    tracing::warn!("Telegram storage unavailable");
                    sleep(Duration::from_secs(5)).await
                }
            }
            _ => sleep(Duration::from_secs(3)).await,
        }
    }
}

async fn poll(client: &reqwest::Client, db: &Database, mut bot: Bot) -> Result<(), StorageError> {
    let body =
        json!({"timeout":12,"offset":bot.next_update,"limit":1,"allowed_updates":["message"]});
    let updates: Vec<Update> = match call(client, &bot.token, "getUpdates", body).await {
        Ok(updates) => updates,
        Err(issue) => {
            db.bot_issue(&bot.session, Some(issue)).await?;
            sleep(Duration::from_secs(if issue == "busy" { 60 } else { 10 })).await;
            return Ok(());
        }
    };
    if bot.issue.is_some() {
        db.bot_issue(&bot.session, None).await?
    }
    let Some(update) = updates.into_iter().next() else {
        return Ok(());
    };
    let mut reply = None;
    let mut change = None;
    let now = chrono::Local::now();
    let day = now.format("%Y-%m-%d").to_string();
    let time = now.format("%H:%M").to_string();
    if let Some(message) = update.message
        && conversation::authorized(&bot, &message)
    {
        let photo = message
            .photo
            .as_ref()
            .and_then(|sizes| sizes.last())
            .or_else(|| {
                message
                    .document
                    .as_ref()
                    .filter(|d| matches!(d.mime_type.as_deref(), Some("image/png" | "image/jpeg")))
            });
        let code = match photo {
            Some(file) => api::photo(client, &bot.token, file).await,
            None => None,
        };
        let (text, new) = conversation::answer(db, &mut bot, &message, code, &day, &time).await?;
        reply = Some((message.chat.id, text));
        change = new;
    }
    let result = db
        .advance_bot(&bot, update.update_id + 1, &day, change)
        .await?;
    if let Some((id, text)) = reply
        && let Some(text) = conversation::receipt(result, text, &day)
    {
        let body = json!({"chat_id":id,"text":text,"link_preview_options":{"is_disabled":true}});
        if call::<Value>(client, &bot.token, "sendMessage", body)
            .await
            .is_err()
        {
            tracing::warn!("Telegram reply failed");
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests;
