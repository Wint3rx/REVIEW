mod config;
mod db;
mod error;
mod handlers;
mod models;
mod services;

use axum::{
    routing::{get, post, put, delete},
    Router,
};
use std::sync::Arc;
use tower_http::cors::{Any, CorsLayer};
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

use crate::config::Config;
use crate::db::Database;
use crate::services::backup::BackupService;

pub struct AppState {
    pub db: Database,
    pub config: Config,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    // Initialize tracing
    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "inventory_manager=debug,tower_http=debug".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    // Load configuration
    dotenv::dotenv().ok();
    let config = Config::from_env()?;

    // Initialize database
    let db = Database::new(&config.database_url).await?;
    db.run_migrations().await?;

    // Create app state
    let state = Arc::new(AppState { db, config: config.clone() });

    // Start backup service in background
    if config.backup_enabled {
        let backup_service = BackupService::new(state.clone());
        tokio::spawn(async move {
            backup_service.start_scheduled_backups().await;
        });
    }

    // Configure CORS
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    // Build router
    let app = Router::new()
        // Health check
        .route("/health", get(handlers::health_check))
        // Products routes
        .route("/api/products", get(handlers::products::list_products))
        .route("/api/products", post(handlers::products::create_product))
        .route("/api/products/:id", get(handlers::products::get_product))
        .route("/api/products/:id", put(handlers::products::update_product))
        .route("/api/products/:id", delete(handlers::products::delete_product))
        // Stock operations
        .route("/api/products/:id/stock/add", post(handlers::products::add_stock))
        .route("/api/products/:id/stock/remove", post(handlers::products::remove_stock))
        // Search
        .route("/api/products/search/:query", get(handlers::products::search_products))
        // Export to Excel
        .route("/api/inventory/export", get(handlers::export::export_inventory))
        // Ventas (POS)
        .route("/api/ventas", post(handlers::ventas::procesar_transaccion_venta))
        .route("/api/ventas/historial", get(handlers::ventas::obtener_historial_ventas))
        .route("/api/estadisticas", get(handlers::ventas::obtener_estadisticas_financieras))
        .layer(cors)
        .with_state(state);

    // Start server
    let addr = format!("{}:{}", config.server_host, config.server_port);
    let listener = tokio::net::TcpListener::bind(&addr).await?;
    
    tracing::info!("🚀 Server running on http://{}", addr);
    
    axum::serve(listener, app).await?;

    Ok(())
}
