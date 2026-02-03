use axum::{extract::State, Json};
use chrono::Utc;
use rust_decimal::prelude::*;
use std::sync::Arc;

use crate::{
    error::AppError,
    models::{ApiResponse, ProcesarVentaRequest, Product, Venta, VentaResponse, EstadisticasFinancieras},
    AppState,
};

const UMBRAL_STOCK_BAJO: i32 = 5;

/// Procesa una transacción de venta de forma atómica
pub async fn procesar_transaccion_venta(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<ProcesarVentaRequest>,
) -> Result<Json<ApiResponse<VentaResponse>>, AppError> {
    // Iniciar transacción
    let mut tx = state.db.pool().begin().await?;

    // 1. Obtener el producto y verificar stock
    let producto: Product = sqlx::query_as::<_, Product>(
        r#"
        SELECT id, name, category, stock, price, precio_compra, precio_venta, created_at, updated_at
        FROM products
        WHERE id = ?
        "#,
    )
    .bind(&payload.producto_id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|_| AppError::NotFound(format!("Producto {} no encontrado", payload.producto_id)))?;

    // 2. Verificar stock suficiente
    if producto.stock < payload.cantidad {
        return Err(AppError::BadRequest(format!(
            "Stock insuficiente. Disponible: {}, Solicitado: {}",
            producto.stock, payload.cantidad
        )));
    }

    // 3. Calcular precios usando rust_decimal para precisión
    let precio_venta = producto.get_precio_venta();
    let precio_compra_decimal = Decimal::from_f64(producto.precio_compra)
        .ok_or_else(|| AppError::BadRequest("Error al calcular precio de compra".to_string()))?;
    let precio_venta_decimal = Decimal::from_f64(precio_venta)
        .ok_or_else(|| AppError::BadRequest("Error al calcular precio de venta".to_string()))?;
    let cantidad_decimal = Decimal::from(payload.cantidad);

    let total_venta_decimal = precio_venta_decimal * cantidad_decimal;
    let utilidad_neta_decimal = (precio_venta_decimal - precio_compra_decimal) * cantidad_decimal;

    let total_venta = total_venta_decimal
        .to_f64()
        .ok_or_else(|| AppError::BadRequest("Error al calcular total de venta".to_string()))?;
    let utilidad_neta = utilidad_neta_decimal
        .to_f64()
        .ok_or_else(|| AppError::BadRequest("Error al calcular utilidad neta".to_string()))?;

    // 4. Restar stock
    let nuevo_stock = producto.stock - payload.cantidad;
    sqlx::query(
        r#"
        UPDATE products
        SET stock = ?, updated_at = ?
        WHERE id = ?
        "#,
    )
    .bind(nuevo_stock)
    .bind(Utc::now())
    .bind(&payload.producto_id)
    .execute(&mut *tx)
    .await?;

    // 5. Registrar transacción de stock
    sqlx::query(
        r#"
        INSERT INTO stock_transactions (product_id, transaction_type, quantity, reason)
        VALUES (?, 'OUT', ?, 'Venta POS')
        "#,
    )
    .bind(&payload.producto_id)
    .bind(payload.cantidad)
    .execute(&mut *tx)
    .await?;

    // 6. Insertar registro de venta
    let venta_result: sqlx::sqlite::SqliteQueryResult = sqlx::query(
        r#"
        INSERT INTO ventas (producto_id, producto_nombre, cantidad, precio_compra_at_time, precio_venta_at_time, total_venta, utilidad_neta)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        "#,
    )
    .bind(&payload.producto_id)
    .bind(&producto.name)
    .bind(payload.cantidad)
    .bind(producto.precio_compra)
    .bind(precio_venta)
    .bind(total_venta)
    .bind(utilidad_neta)
    .execute(&mut *tx)
    .await?;

    let venta_id = venta_result.last_insert_rowid();

    // Obtener la venta completa
    let venta: Venta = sqlx::query_as(
        r#"
        SELECT id, producto_id, producto_nombre, cantidad, precio_compra_at_time, precio_venta_at_time, total_venta, utilidad_neta, timestamp
        FROM ventas
        WHERE id = ?
        "#,
    )
    .bind(venta_id)
    .fetch_one(&mut *tx)
    .await?;

    // 7. Commit de la transacción
    tx.commit().await?;

    // 8. Verificar stock bajo
    let stock_bajo = nuevo_stock < UMBRAL_STOCK_BAJO;

    let response = VentaResponse {
        venta,
        stock_bajo,
        stock_restante: nuevo_stock,
    };

    Ok(Json(ApiResponse::success(response)))
}

/// Obtiene el historial de ventas
pub async fn obtener_historial_ventas(
    State(state): State<Arc<AppState>>,
) -> Result<Json<ApiResponse<Vec<Venta>>>, AppError> {
    let ventas: Vec<Venta> = sqlx::query_as::<_, Venta>(
        r#"
        SELECT id, producto_id, producto_nombre, cantidad, precio_compra_at_time, precio_venta_at_time, total_venta, utilidad_neta, timestamp
        FROM ventas
        ORDER BY timestamp DESC
        "#,
    )
    .fetch_all(state.db.pool())
    .await?;

    Ok(Json(ApiResponse::success(ventas)))
}

/// Obtiene estadísticas financieras para el dashboard
pub async fn obtener_estadisticas_financieras(
    State(state): State<Arc<AppState>>,
) -> Result<Json<ApiResponse<EstadisticasFinancieras>>, AppError> {
    // Obtener todos los productos
    let productos: Vec<Product> = sqlx::query_as::<_, Product>(
        r#"
        SELECT id, name, category, stock, price, precio_compra, precio_venta, created_at, updated_at
        FROM products
        "#,
    )
    .fetch_all(state.db.pool())
    .await?;

    // Calcular valores usando rust_decimal para precisión
    let mut valor_total_compra = Decimal::ZERO;
    let mut valor_total_venta = Decimal::ZERO;
    let mut productos_stock_bajo = 0;

    for producto in &productos {
        let stock_decimal = Decimal::from(producto.stock);
        let precio_compra_decimal = Decimal::from_f64(producto.precio_compra).unwrap_or(Decimal::ZERO);
        let precio_venta = producto.get_precio_venta();
        let precio_venta_decimal = Decimal::from_f64(precio_venta).unwrap_or(Decimal::ZERO);

        valor_total_compra += precio_compra_decimal * stock_decimal;
        valor_total_venta += precio_venta_decimal * stock_decimal;

        if producto.stock < UMBRAL_STOCK_BAJO {
            productos_stock_bajo += 1;
        }
    }

    let ganancia_estimada = valor_total_venta - valor_total_compra;

    let estadisticas = EstadisticasFinancieras {
        valor_total_inventario_compra: valor_total_compra.to_f64().unwrap_or(0.0),
        valor_total_inventario_venta: valor_total_venta.to_f64().unwrap_or(0.0),
        ganancia_estimada: ganancia_estimada.to_f64().unwrap_or(0.0),
        productos_stock_bajo,
        total_productos: productos.len() as i32,
    };

    Ok(Json(ApiResponse::success(estadisticas)))
}
