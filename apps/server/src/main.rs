mod config;

use infrastructure::Database;
use tokio::{net::TcpListener, signal};
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt()
        .json()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .init();
    let config = config::Config::load()?;
    let db = Database::open(&config.database).await?;
    let app = server::router(db.clone(), config.assets, config.origin);
    let listener = TcpListener::bind(config.address).await?;
    tracing::info!(address=%listener.local_addr()?, "Listening");
    let worker = tokio::spawn(server::telegram::run(db.clone()));
    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown())
        .await?;
    worker.abort();
    db.close().await;
    Ok(())
}

async fn shutdown() {
    #[cfg(unix)]
    let terminate = async {
        match signal::unix::signal(signal::unix::SignalKind::terminate()) {
            Ok(mut stream) => {
                stream.recv().await;
            }
            Err(error) => tracing::error!(%error,"Cannot register SIGTERM"),
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        result = signal::ctrl_c() => if let Err(error)=result {
            tracing::error!(%error,"Signal handler failed");
        },
        () = terminate => {}
    }
    tracing::info!("Shutting down");
}
