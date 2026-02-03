use axum::{
    extract::{Path, State},
    Json,
};
use chrono::Utc;
use std::sync::Arc;

use crate::error::{AppError, Result};
use crate::models::{
    ApiResponse, CreateProductRequest, Product, StockOperationRequest, 
    UpdateProductRequest,
};
use crate::AppState;

/// List all products
pub async fn list_products(
    State(state): State<Arc<AppState>>,
) -> Result<Json<ApiResponse<Vec<Product>>>> {
    let products = sqlx::query_as::<_, Product>(
        "SELECT * FROM products ORDER BY updated_at DESC"
    )
    .fetch_all(state.db.pool())
    .await?;

    Ok(Json(ApiResponse::success(products)))
}

/// Get a single product by ID
pub async fn get_product(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
) -> Result<Json<ApiResponse<Product>>> {
    let product = sqlx::query_as::<_, Product>(
        "SELECT * FROM products WHERE id = ?"
    )
    .bind(&id)
    .fetch_optional(state.db.pool())
    .await?
    .ok_or_else(|| AppError::NotFound(format!("Product with ID '{}' not found", id)))?;

    Ok(Json(ApiResponse::success(product)))
}

/// Create a new product
pub async fn create_product(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<CreateProductRequest>,
) -> Result<Json<ApiResponse<Product>>> {
    // Validate ID format (alphanumeric)
    if !payload.id.chars().all(|c| c.is_alphanumeric() || c == '-' || c == '_') {
        return Err(AppError::Validation(
            "ID must be alphanumeric (can include '-' and '_')".to_string()
        ));
    }

    if payload.name.is_empty() {
        return Err(AppError::Validation("Product name cannot be empty".to_string()));
    }

    if payload.stock < 0 {
        return Err(AppError::Validation("Stock cannot be negative".to_string()));
    }

    if payload.precio_compra < 0.0 {
        return Err(AppError::Validation("Precio de compra cannot be negative".to_string()));
    }

    if let Some(pv) = payload.precio_venta {
        if pv < 0.0 {
            return Err(AppError::Validation("Precio de venta cannot be negative".to_string()));
        }
    }

    // Check if ID already exists
    let exists = sqlx::query_scalar::<_, i32>(
        "SELECT COUNT(*) FROM products WHERE id = ?"
    )
    .bind(&payload.id)
    .fetch_one(state.db.pool())
    .await?;

    if exists > 0 {
        return Err(AppError::Validation(
            format!("Product with ID '{}' already exists", payload.id)
        ));
    }

    let now = Utc::now();
    let product = sqlx::query_as::<_, Product>(
        r#"
        INSERT INTO products (id, name, category, stock, price, precio_compra, precio_venta, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        RETURNING *
        "#,
    )
    .bind(&payload.id)
    .bind(&payload.name)
    .bind(&payload.category)
    .bind(payload.stock)
    .bind(payload.precio_compra) // Mantener price igual a precio_compra para compatibilidad
    .bind(payload.precio_compra)
    .bind(payload.precio_venta)
    .bind(now)
    .bind(now)
    .fetch_one(state.db.pool())
    .await?;

    tracing::info!("Created product: {}", product.id);
    Ok(Json(ApiResponse::success(product)))
}

/// Update a product
pub async fn update_product(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
    Json(payload): Json<UpdateProductRequest>,
) -> Result<Json<ApiResponse<Product>>> {
    // Check if product exists
    let existing = sqlx::query_as::<_, Product>(
        "SELECT * FROM products WHERE id = ?"
    )
    .bind(&id)
    .fetch_optional(state.db.pool())
    .await?
    .ok_or_else(|| AppError::NotFound(format!("Product with ID '{}' not found", id)))?;

    let name = payload.name.unwrap_or(existing.name);
    let category = payload.category.unwrap_or(existing.category);
    let precio_compra = payload.precio_compra.unwrap_or(existing.precio_compra);
    let precio_venta = payload.precio_venta.or(existing.precio_venta);

    if name.is_empty() {
        return Err(AppError::Validation("Product name cannot be empty".to_string()));
    }

    if precio_compra < 0.0 {
        return Err(AppError::Validation("Precio de compra cannot be negative".to_string()));
    }

    if let Some(pv) = precio_venta {
        if pv < 0.0 {
            return Err(AppError::Validation("Precio de venta cannot be negative".to_string()));
        }
    }

    let now = Utc::now();
    let product = sqlx::query_as::<_, Product>(
        r#"
        UPDATE products 
        SET name = ?, category = ?, price = ?, precio_compra = ?, precio_venta = ?, updated_at = ?
        WHERE id = ?
        RETURNING *
        "#,
    )
    .bind(name)
    .bind(category)
    .bind(precio_compra) // Mantener price sincronizado con precio_compra
    .bind(precio_compra)
    .bind(precio_venta)
    .bind(now)
    .bind(&id)
    .fetch_one(state.db.pool())
    .await?;

    tracing::info!("Updated product: {}", product.id);
    Ok(Json(ApiResponse::success(product)))
}

/// Delete a product
pub async fn delete_product(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
) -> Result<Json<ApiResponse<()>>> {
    let result = sqlx::query("DELETE FROM products WHERE id = ?")
        .bind(&id)
        .execute(state.db.pool())
        .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound(format!("Product with ID '{}' not found", id)));
    }

    tracing::info!("Deleted product: {}", id);
    Ok(Json(ApiResponse {
        success: true,
        data: None,
        message: Some("Product deleted successfully".to_string()),
    }))
}

/// Add stock to a product
pub async fn add_stock(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
    Json(payload): Json<StockOperationRequest>,
) -> Result<Json<ApiResponse<Product>>> {
    if payload.quantity <= 0 {
        return Err(AppError::Validation("Quantity must be positive".to_string()));
    }

    let mut tx = state.db.pool().begin().await?;

    // Update product stock
    let now = Utc::now();
    let product = sqlx::query_as::<_, Product>(
        r#"
        UPDATE products 
        SET stock = stock + ?, updated_at = ?
        WHERE id = ?
        RETURNING *
        "#,
    )
    .bind(payload.quantity)
    .bind(now)
    .bind(&id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("Product with ID '{}' not found", id)))?;

    // Record transaction
    sqlx::query(
        r#"
        INSERT INTO stock_transactions (product_id, transaction_type, quantity, reason)
        VALUES (?, 'IN', ?, ?)
        "#,
    )
    .bind(&id)
    .bind(payload.quantity)
    .bind(&payload.reason)
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;

    tracing::info!("Added {} units to product: {}", payload.quantity, id);
    Ok(Json(ApiResponse::success(product)))
}

/// Remove stock from a product
pub async fn remove_stock(
    State(state): State<Arc<AppState>>,
    Path(id): Path<String>,
    Json(payload): Json<StockOperationRequest>,
) -> Result<Json<ApiResponse<Product>>> {
    if payload.quantity <= 0 {
        return Err(AppError::Validation("Quantity must be positive".to_string()));
    }

    let mut tx = state.db.pool().begin().await?;

    // Check current stock
    let current_stock = sqlx::query_scalar::<_, i32>(
        "SELECT stock FROM products WHERE id = ?"
    )
    .bind(&id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| AppError::NotFound(format!("Product with ID '{}' not found", id)))?;

    if current_stock < payload.quantity {
        return Err(AppError::InsufficientStock(
            format!(
                "Insufficient stock. Available: {}, Requested: {}",
                current_stock, payload.quantity
            )
        ));
    }

    // Update product stock
    let now = Utc::now();
    let product = sqlx::query_as::<_, Product>(
        r#"
        UPDATE products 
        SET stock = stock - ?, updated_at = ?
        WHERE id = ?
        RETURNING *
        "#,
    )
    .bind(payload.quantity)
    .bind(now)
    .bind(&id)
    .fetch_one(&mut *tx)
    .await?;

    // Record transaction
    sqlx::query(
        r#"
        INSERT INTO stock_transactions (product_id, transaction_type, quantity, reason)
        VALUES (?, 'OUT', ?, ?)
        "#,
    )
    .bind(&id)
    .bind(payload.quantity)
    .bind(&payload.reason)
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;

    tracing::info!("Removed {} units from product: {}", payload.quantity, id);
    Ok(Json(ApiResponse::success(product)))
}

/// Search products by ID, name, or category
pub async fn search_products(
    State(state): State<Arc<AppState>>,
    Path(query): Path<String>,
) -> Result<Json<ApiResponse<Vec<Product>>>> {
    let search_pattern = format!("%{}%", query);
    
    let products = sqlx::query_as::<_, Product>(
        r#"
        SELECT * FROM products 
        WHERE id LIKE ? OR name LIKE ? OR category LIKE ?
        ORDER BY updated_at DESC
        "#,
    )
    .bind(&search_pattern)
    .bind(&search_pattern)
    .bind(&search_pattern)
    .fetch_all(state.db.pool())
    .await?;

    Ok(Json(ApiResponse::success(products)))
}
