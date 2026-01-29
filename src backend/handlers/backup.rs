use axum::{extract::State, Json};
use std::sync::Arc;

use crate::error::Result;
use crate::models::ApiResponse;
use crate::services::backup::BackupService;
use crate::AppState;

/// Trigger a manual backup
pub async fn trigger_backup(
    State(state): State<Arc<AppState>>,
) -> Result<Json<ApiResponse<()>>> {
    let backup_service = BackupService::new(state);
    
    backup_service.perform_backup().await?;

    Ok(Json(ApiResponse {
        success: true,
        data: None,
        message: Some("Backup completed and sent successfully".to_string()),
    }))
}
