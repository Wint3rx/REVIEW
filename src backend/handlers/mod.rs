pub mod products;
pub mod backup;
pub mod export;
pub mod ventas;

use axum::Json;
use serde_json::{json, Value};

pub async fn health_check() -> Json<Value> {
    Json(json!({
        "status": "healthy",
        "service": "Nova Inventory Suite - Inventory API",
        "version": "1.2.1"
    }))
}
