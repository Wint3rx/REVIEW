use chrono::Utc;
use lettre::{
    message::{header::ContentType, Attachment, MultiPart, SinglePart},
    transport::smtp::authentication::Credentials,
    Message, SmtpTransport, Transport,
};
use std::sync::Arc;
use tokio::time::{sleep, Duration};

use crate::error::{AppError, Result};
use crate::models::{Product, StockTransaction};
use crate::AppState;

pub struct BackupService {
    state: Arc<AppState>,
}

impl BackupService {
    pub fn new(state: Arc<AppState>) -> Self {
        Self { state }
    }

    /// Start scheduled backups
    pub async fn start_scheduled_backups(self) {
        let interval = Duration::from_secs(self.state.config.backup_schedule_hours * 3600);
        
        tracing::info!(
            "📅 Backup service started. Running every {} hours",
            self.state.config.backup_schedule_hours
        );

        loop {
            sleep(interval).await;
            
            if let Err(e) = self.perform_backup().await {
                tracing::error!("Backup failed: {}", e);
            }
        }
    }

    /// Perform a backup and send via email
    pub async fn perform_backup(&self) -> Result<()> {
        tracing::info!("🔄 Starting backup process...");

        // Generate backup data
        let backup_json = self.generate_backup().await?;
        
        // Send email
        self.send_backup_email(backup_json).await?;

        tracing::info!("✅ Backup completed successfully");
        Ok(())
    }

    /// Generate JSON backup of the database
    async fn generate_backup(&self) -> Result<String> {
        #[derive(serde::Serialize)]
        struct BackupData {
            timestamp: String,
            products: Vec<Product>,
            transactions: Vec<StockTransaction>,
            summary: BackupSummary,
        }

        #[derive(serde::Serialize)]
        struct BackupSummary {
            total_products: usize,
            total_stock: i32,
            total_value: f64,
            total_transactions: usize,
        }

        // Fetch all products
        let products = sqlx::query_as::<_, Product>("SELECT * FROM products")
            .fetch_all(self.state.db.pool())
            .await?;

        // Fetch all transactions
        let transactions = sqlx::query_as::<_, StockTransaction>(
            "SELECT * FROM stock_transactions ORDER BY created_at DESC"
        )
        .fetch_all(self.state.db.pool())
        .await?;

        // Calculate summary
        let total_stock: i32 = products.iter().map(|p| p.stock).sum();
        let total_value: f64 = products.iter().map(|p| p.stock as f64 * p.price).sum();

        let backup_data = BackupData {
            timestamp: Utc::now().to_rfc3339(),
            summary: BackupSummary {
                total_products: products.len(),
                total_stock,
                total_value,
                total_transactions: transactions.len(),
            },
            products,
            transactions,
        };

        serde_json::to_string_pretty(&backup_data)
            .map_err(|e| AppError::Internal(format!("Failed to serialize backup: {}", e)))
    }

    /// Send backup via email
    async fn send_backup_email(&self, backup_json: String) -> Result<()> {
        let config = &self.state.config;

        // Validate email configuration
        if config.smtp_username.is_empty() || config.smtp_password.is_empty() {
            return Err(AppError::Email(
                "SMTP credentials not configured".to_string()
            ));
        }

        let timestamp = Utc::now().format("%Y-%m-%d_%H-%M-%S");
        let filename = format!("inventory_backup_{}.json", timestamp);

        // Create email
        let email = Message::builder()
            .from(
                config.smtp_from
                    .parse()
                    .map_err(|e| AppError::Email(format!("Invalid from address: {}", e)))?
            )
            .to(
                config.backup_email_to
                    .parse()
                    .map_err(|e| AppError::Email(format!("Invalid to address: {}", e)))?
            )
            .subject(format!("Inventory Backup - {}", timestamp))
            .multipart(
                MultiPart::mixed()
                    .singlepart(
                        SinglePart::builder()
                            .header(ContentType::TEXT_PLAIN)
                            .body(format!(
                                "Automated backup of inventory database.\n\n\
                                Timestamp: {}\n\
                                File: {}\n\n\
                                This backup can be stored manually or uploaded to Google Drive.\n\n\
                                --\n\
                                Inventory Manager System",
                                Utc::now().to_rfc2822(),
                                filename
                            ))
                    )
                    .singlepart(
                        Attachment::new(filename)
                            .body(backup_json, ContentType::parse("application/json").unwrap())
                    )
            )
            .map_err(|e| AppError::Email(format!("Failed to build email: {}", e)))?;

        // Configure SMTP transport
        let creds = Credentials::new(
            config.smtp_username.clone(),
            config.smtp_password.clone(),
        );

        let mailer = SmtpTransport::relay(&config.smtp_host)
            .map_err(|e| AppError::Email(format!("Failed to create SMTP transport: {}", e)))?
            .credentials(creds)
            .port(config.smtp_port)
            .build();

        // Send email
        mailer
            .send(&email)
            .map_err(|e| AppError::Email(format!("Failed to send email: {}", e)))?;

        tracing::info!("📧 Backup email sent to {}", config.backup_email_to);
        Ok(())
    }
}
