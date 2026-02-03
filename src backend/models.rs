use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Product {
    pub id: String,
    pub name: String,
    pub category: String,
    pub stock: i32,
    #[serde(skip_serializing)]
    pub price: f64, // Deprecado: usar precio_compra
    pub precio_compra: f64,
    pub precio_venta: Option<f64>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl Product {
    /// Calcula el precio de venta con un margen de ganancia
    /// Si precio_venta ya está definido, lo retorna; de lo contrario, aplica el margen
    pub fn calcular_precio_venta(&self, margen: f64) -> f64 {
        self.precio_venta.unwrap_or(self.precio_compra * margen)
    }

    /// Obtiene el precio de venta usando el margen por defecto (30%)
    pub fn get_precio_venta(&self) -> f64 {
        self.calcular_precio_venta(1.30)
    }
}

#[derive(Debug, Deserialize)]
pub struct CreateProductRequest {
    pub id: String,
    pub name: String,
    pub category: String,
    pub stock: i32,
    pub precio_compra: f64,
    pub precio_venta: Option<f64>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateProductRequest {
    pub name: Option<String>,
    pub category: Option<String>,
    pub precio_compra: Option<f64>,
    pub precio_venta: Option<f64>,
}

#[derive(Debug, Deserialize)]
pub struct StockOperationRequest {
    pub quantity: i32,
    pub reason: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct ApiResponse<T> {
    pub success: bool,
    pub data: Option<T>,
    pub message: Option<String>,
}

impl<T> ApiResponse<T> {
    pub fn success(data: T) -> Self {
        Self {
            success: true,
            data: Some(data),
            message: None,
        }
    }

    pub fn error(message: String) -> ApiResponse<()> {
        ApiResponse {
            success: false,
            data: None,
            message: Some(message),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct StockTransaction {
    pub id: i32,
    pub product_id: String,
    pub transaction_type: String, // "IN" or "OUT"
    pub quantity: i32,
    pub reason: Option<String>,
    pub created_at: DateTime<Utc>,
}

// Modelo para ventas del POS
#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Venta {
    pub id: i32,
    pub producto_id: String,
    pub producto_nombre: String,
    pub cantidad: i32,
    pub precio_compra_at_time: f64,
    pub precio_venta_at_time: f64,
    pub total_venta: f64,
    pub utilidad_neta: f64,
    pub timestamp: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct ProcesarVentaRequest {
    pub producto_id: String,
    pub cantidad: i32,
}

#[derive(Debug, Serialize)]
pub struct VentaResponse {
    pub venta: Venta,
    pub stock_bajo: bool,
    pub stock_restante: i32,
}

// Estadísticas financieras para el dashboard
#[derive(Debug, Serialize)]
pub struct EstadisticasFinancieras {
    pub valor_total_inventario_compra: f64,
    pub valor_total_inventario_venta: f64,
    pub ganancia_estimada: f64,
    pub productos_stock_bajo: i32,
    pub total_productos: i32,
}

// Tipo de reporte para exportación
#[derive(Debug, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TipoReporte {
    Inventario,
    Ventas,
}
