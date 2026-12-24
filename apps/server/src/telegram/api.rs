use reqwest::Client;
use serde::{Deserialize, de::DeserializeOwned};
use serde_json::{Value, json};
use std::time::Duration;

#[derive(Deserialize)]
struct Response<T> {
    result: T,
}
#[derive(Deserialize)]
pub struct Identity {
    pub username: String,
}
#[derive(Deserialize)]
pub struct Update {
    pub update_id: i64,
    pub message: Option<Message>,
}
#[derive(Deserialize)]
pub struct Message {
    pub chat: Chat,
    pub text: Option<String>,
    pub caption: Option<String>,
    pub photo: Option<Vec<Photo>>,
    pub document: Option<Photo>,
}
#[derive(Deserialize)]
pub struct Chat {
    pub id: i64,
    pub r#type: String,
}
#[derive(Deserialize)]
pub struct Photo {
    pub file_id: String,
    pub file_size: Option<u64>,
    pub mime_type: Option<String>,
}
#[derive(Deserialize)]
struct File {
    file_path: String,
}

pub fn client() -> Result<Client, reqwest::Error> {
    Client::builder()
        .connect_timeout(Duration::from_secs(6))
        .timeout(Duration::from_secs(25))
        .redirect(reqwest::redirect::Policy::none())
        .build()
}

// Never propagate reqwest errors containing the bot token in the URL.
pub async fn call<T: DeserializeOwned>(
    client: &Client,
    token: &str,
    method: &str,
    body: Value,
) -> Result<T, &'static str> {
    let response = client
        .post(format!("https://api.telegram.org/bot{token}/{method}"))
        .json(&body)
        .send()
        .await
        .map_err(|_| "network")?;
    match response.status().as_u16() {
        401 | 404 => Err("token"),
        409 => Err("conflict"),
        429 => Err("busy"),
        200 => response
            .json::<Response<T>>()
            .await
            .map(|r| r.result)
            .map_err(|_| "network"),
        _ => Err("network"),
    }
}

pub async fn photo(client: &Client, token: &str, photo: &Photo) -> Option<String> {
    const MAX: u64 = 8 * 1024 * 1024;
    if photo.file_size.is_some_and(|size| size > MAX) {
        return None;
    }
    let file: File = call(client, token, "getFile", json!({"file_id":photo.file_id}))
        .await
        .ok()?;
    let mut response = client
        .get(format!(
            "https://api.telegram.org/file/bot{token}/{}",
            file.file_path
        ))
        .send()
        .await
        .ok()?
        .error_for_status()
        .ok()?;
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.ok()? {
        if (bytes.len() + chunk.len()) as u64 > MAX {
            return None;
        }
        bytes.extend_from_slice(&chunk);
    }
    tokio::task::spawn_blocking(move || super::scan::decode(bytes))
        .await
        .ok()?
}
