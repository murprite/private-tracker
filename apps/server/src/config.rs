use axum::http::{HeaderValue, Uri};
use std::{env, net::SocketAddr, path::PathBuf};

pub struct Config {
    pub address: SocketAddr,
    pub database: PathBuf,
    pub assets: Option<PathBuf>,
    pub origin: Option<HeaderValue>,
}

#[derive(Debug, thiserror::Error)]
#[error("Invalid setting: {0}")]
pub struct InvalidSetting(&'static str);

impl Config {
    pub fn load() -> Result<Self, InvalidSetting> {
        let host = env::var("HOST").unwrap_or_else(|_| "127.0.0.1".into());
        let port = env::var("PORT").unwrap_or_else(|_| "3000".into());
        let address = SocketAddr::new(
            host.parse().map_err(|_| InvalidSetting("HOST"))?,
            port.parse().map_err(|_| InvalidSetting("PORT"))?,
        );
        let database = env::var_os("DATABASE_PATH")
            .map(PathBuf::from)
            .unwrap_or_else(|| "tracker.sqlite".into());
        let assets = env::var_os("STATIC_DIR").map(PathBuf::from);
        if assets
            .as_ref()
            .is_some_and(|dir| !dir.join("index.html").is_file())
        {
            return Err(InvalidSetting("STATIC_DIR"));
        }
        let origin = env::var("CORS_ORIGIN").ok().map(parse_origin).transpose()?;
        Ok(Self {
            address,
            database,
            assets,
            origin,
        })
    }
}

fn parse_origin(value: String) -> Result<HeaderValue, InvalidSetting> {
    let invalid = || InvalidSetting("CORS_ORIGIN");
    let uri: Uri = value.parse().map_err(|_| invalid())?;
    if !matches!(uri.scheme_str(), Some("http" | "https"))
        || uri.host().is_none()
        || value.ends_with('/')
        || uri.path() != "/"
        || uri.query().is_some()
    {
        return Err(invalid());
    }
    value.parse().map_err(|_| invalid())
}
