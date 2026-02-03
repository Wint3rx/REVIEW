use axum::{
    extract::{Query, State},
    http::{header, HeaderMap, StatusCode},
};
use chrono::Local;
use rust_xlsxwriter::*;
use serde::Deserialize;
use std::sync::Arc;

use crate::error::{AppError, Result};
use crate::models::{Product, Venta};
use crate::AppState;

#[derive(Debug, Deserialize)]
pub struct ExportQuery {
    #[serde(default = "default_tipo")]
    pub tipo: String,
}

fn default_tipo() -> String {
    "inventario".to_string()
}

/// Export all products to Excel with professional formatting
pub async fn export_inventory(
    Query(params): Query<ExportQuery>,
    State(state): State<Arc<AppState>>,
) -> Result<(StatusCode, HeaderMap, Vec<u8>)> {
    match params.tipo.as_str() {
        "ventas" => export_ventas_report(state).await,
        _ => export_inventario_report(state).await,
    }
}

/// Export inventory report
async fn export_inventario_report(state: Arc<AppState>) -> Result<(StatusCode, HeaderMap, Vec<u8>)> {
    // Fetch all products from database
    let products = sqlx::query_as::<_, Product>(
        "SELECT * FROM products ORDER BY category, id"
    )
    .fetch_all(state.db.pool())
    .await?;

    // Create a new workbook
    let mut workbook = Workbook::new();
    let worksheet = workbook.add_worksheet();

    // Define formats
    // Header format: Navy blue background with white bold text
    let header_format = Format::new()
        .set_bold()
        .set_font_color(Color::White)
        .set_background_color(Color::RGB(0x1F4E78)) // Navy blue
        .set_border(FormatBorder::Thin)
        .set_align(FormatAlign::Center);

    // Currency format for prices
    let currency_format = Format::new()
        .set_num_format("Q#,##0.00")
        .set_border(FormatBorder::Thin);

    // Number format for stock
    let number_format = Format::new()
        .set_num_format("#,##0")
        .set_border(FormatBorder::Thin)
        .set_align(FormatAlign::Center);

    // Date format
    let date_format = Format::new()
        .set_num_format("yyyy-mm-dd hh:mm:ss")
        .set_border(FormatBorder::Thin);

    // Text format with borders
    let text_format = Format::new()
        .set_border(FormatBorder::Thin);

    // Write headers
    let headers = vec![
        "ID Producto",
        "Nombre",
        "Categoría",
        "Stock",
        "Precio Compra",
        "Precio Venta",
        "Valor Inventario Compra",
        "Valor Inventario Venta",
        "Última Actualización",
    ];

    for (col, header) in headers.iter().enumerate() {
        worksheet.write_string_with_format(0, col as u16, *header, &header_format)?;
    }

    // Write data rows
    for (row_idx, product) in products.iter().enumerate() {
        let row = (row_idx + 1) as u32; // +1 because row 0 is headers

        // Calculate sale price (use precio_venta or calculate with 30% margin)
        let precio_venta = product.precio_venta.unwrap_or(product.precio_compra * 1.30);
        let valor_compra = product.stock as f64 * product.precio_compra;
        let valor_venta = product.stock as f64 * precio_venta;

        // ID
        worksheet.write_string_with_format(row, 0, &product.id, &text_format)?;
        
        // Name
        worksheet.write_string_with_format(row, 1, &product.name, &text_format)?;
        
        // Category
        worksheet.write_string_with_format(row, 2, &product.category, &text_format)?;
        
        // Stock
        worksheet.write_number_with_format(row, 3, product.stock as f64, &number_format)?;
        
        // Precio Compra
        worksheet.write_number_with_format(row, 4, product.precio_compra, &currency_format)?;
        
        // Precio Venta
        worksheet.write_number_with_format(row, 5, precio_venta, &currency_format)?;
        
        // Valor Inventario Compra
        worksheet.write_number_with_format(row, 6, valor_compra, &currency_format)?;
        
        // Valor Inventario Venta
        worksheet.write_number_with_format(row, 7, valor_venta, &currency_format)?;
        
        // Updated At
        let datetime_str = product.updated_at.format("%Y-%m-%d %H:%M:%S").to_string();
        worksheet.write_string_with_format(row, 8, &datetime_str, &date_format)?;
    }

    // Auto-fit columns
    worksheet.set_column_width(0, 15)?; // ID
    worksheet.set_column_width(1, 30)?; // Name
    worksheet.set_column_width(2, 20)?; // Category
    worksheet.set_column_width(3, 10)?; // Stock
    worksheet.set_column_width(4, 15)?; // Precio Compra
    worksheet.set_column_width(5, 15)?; // Precio Venta
    worksheet.set_column_width(6, 20)?; // Valor Inventario Compra
    worksheet.set_column_width(7, 20)?; // Valor Inventario Venta
    worksheet.set_column_width(8, 20)?; // Updated At

    // Enable auto-filter on header row
    let last_col = (headers.len() - 1) as u16;
    let last_row = products.len() as u32;
    worksheet.autofilter(0, 0, last_row, last_col)?;

    // Freeze the header row
    worksheet.set_freeze_panes(1, 0)?;

    // Save to buffer
    let buffer = workbook.save_to_buffer()
        .map_err(|e| AppError::Internal(format!("Failed to generate Excel file: {}", e)))?;

    // Generate filename with current date
    let filename = format!(
        "Inventario_Tienda_{}.xlsx",
        Local::now().format("%Y-%m-%d_%H-%M-%S")
    );
    
    // Create headers
    let mut headers = HeaderMap::new();
    headers.insert(
        header::CONTENT_TYPE,
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            .parse()
            .unwrap(),
    );
    headers.insert(
        header::CONTENT_DISPOSITION,
        format!("attachment; filename=\"{}\"", filename)
            .parse()
            .unwrap(),
    );

    tracing::info!("📊 Exported {} products to Excel", products.len());

    Ok((StatusCode::OK, headers, buffer))
}

/// Export sales report
async fn export_ventas_report(state: Arc<AppState>) -> Result<(StatusCode, HeaderMap, Vec<u8>)> {
    // Fetch all sales from database
    let ventas = sqlx::query_as::<_, Venta>(
        "SELECT * FROM ventas ORDER BY timestamp DESC"
    )
    .fetch_all(state.db.pool())
    .await?;

    // Create a new workbook
    let mut workbook = Workbook::new();
    let worksheet = workbook.add_worksheet();

    // Define formats
    let header_format = Format::new()
        .set_bold()
        .set_font_color(Color::White)
        .set_background_color(Color::RGB(0x1F4E78))
        .set_border(FormatBorder::Thin)
        .set_align(FormatAlign::Center);

    let currency_format = Format::new()
        .set_num_format("Q#,##0.00")
        .set_border(FormatBorder::Thin);

    let number_format = Format::new()
        .set_num_format("#,##0")
        .set_border(FormatBorder::Thin)
        .set_align(FormatAlign::Center);

    let date_format = Format::new()
        .set_num_format("yyyy-mm-dd hh:mm:ss")
        .set_border(FormatBorder::Thin);

    let text_format = Format::new()
        .set_border(FormatBorder::Thin);

    // Formato especial para utilidad (verde si positivo)
    let utilidad_format = Format::new()
        .set_num_format("Q#,##0.00")
        .set_border(FormatBorder::Thin)
        .set_font_color(Color::RGB(0x006100)); // Verde oscuro

    // Write headers
    let headers = vec![
        "ID Venta",
        "Fecha",
        "Producto ID",
        "Producto",
        "Cantidad",
        "Precio Compra",
        "Precio Venta",
        "Total Venta",
        "Utilidad Neta",
    ];

    for (col, header) in headers.iter().enumerate() {
        worksheet.write_string_with_format(0, col as u16, *header, &header_format)?;
    }

    // Calculate totals
    let mut total_ventas = 0.0;
    let mut total_utilidad = 0.0;

    // Write data rows
    for (row_idx, venta) in ventas.iter().enumerate() {
        let row = (row_idx + 1) as u32;

        total_ventas += venta.total_venta;
        total_utilidad += venta.utilidad_neta;

        worksheet.write_number_with_format(row, 0, venta.id as f64, &number_format)?;
        
        let datetime_str = venta.timestamp.format("%Y-%m-%d %H:%M:%S").to_string();
        worksheet.write_string_with_format(row, 1, &datetime_str, &date_format)?;
        
        worksheet.write_string_with_format(row, 2, &venta.producto_id, &text_format)?;
        worksheet.write_string_with_format(row, 3, &venta.producto_nombre, &text_format)?;
        worksheet.write_number_with_format(row, 4, venta.cantidad as f64, &number_format)?;
        worksheet.write_number_with_format(row, 5, venta.precio_compra_at_time, &currency_format)?;
        worksheet.write_number_with_format(row, 6, venta.precio_venta_at_time, &currency_format)?;
        worksheet.write_number_with_format(row, 7, venta.total_venta, &currency_format)?;
        worksheet.write_number_with_format(row, 8, venta.utilidad_neta, &utilidad_format)?;
    }

    // Add summary row
    if !ventas.is_empty() {
        let summary_row = (ventas.len() + 2) as u32;
        
        let summary_label_format = Format::new()
            .set_bold()
            .set_background_color(Color::RGB(0xE7E6E6))
            .set_border(FormatBorder::Thin);

        let summary_value_format = Format::new()
            .set_bold()
            .set_num_format("Q#,##0.00")
            .set_background_color(Color::RGB(0xE7E6E6))
            .set_border(FormatBorder::Thin);

        worksheet.write_string_with_format(summary_row, 6, "TOTALES:", &summary_label_format)?;
        worksheet.write_number_with_format(summary_row, 7, total_ventas, &summary_value_format)?;
        worksheet.write_number_with_format(summary_row, 8, total_utilidad, &summary_value_format)?;
    }

    // Auto-fit columns
    worksheet.set_column_width(0, 10)?;  // ID
    worksheet.set_column_width(1, 20)?;  // Fecha
    worksheet.set_column_width(2, 15)?;  // Producto ID
    worksheet.set_column_width(3, 30)?;  // Producto
    worksheet.set_column_width(4, 10)?;  // Cantidad
    worksheet.set_column_width(5, 15)?;  // Precio Compra
    worksheet.set_column_width(6, 15)?;  // Precio Venta
    worksheet.set_column_width(7, 15)?;  // Total Venta
    worksheet.set_column_width(8, 15)?;  // Utilidad Neta

    // Enable auto-filter
    let last_col = (headers.len() - 1) as u16;
    let last_row = ventas.len() as u32;
    if last_row > 0 {
        worksheet.autofilter(0, 0, last_row, last_col)?;
    }

    // Freeze header row
    worksheet.set_freeze_panes(1, 0)?;

    // Save to buffer
    let buffer = workbook.save_to_buffer()
        .map_err(|e| AppError::Internal(format!("Failed to generate Excel file: {}", e)))?;

    // Generate filename
    let filename = format!(
        "Reporte_Ventas_{}.xlsx",
        Local::now().format("%Y-%m-%d_%H-%M-%S")
    );
    
    // Create headers
    let mut headers = HeaderMap::new();
    headers.insert(
        header::CONTENT_TYPE,
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            .parse()
            .unwrap(),
    );
    headers.insert(
        header::CONTENT_DISPOSITION,
        format!("attachment; filename=\"{}\"", filename)
            .parse()
            .unwrap(),
    );

    tracing::info!("📊 Exported {} sales to Excel", ventas.len());

    Ok((StatusCode::OK, headers, buffer))
}
