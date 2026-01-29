pub mod products;
pub mod backup;

use axum::Json;
use serde_json::{json, Value};

pub async fn health_check() -> Json<Value> {
    Json(json!({
        "status": "healthy",
        "service": "Inventory Manager API",
        "version": "0.1.0"
    }))
}
