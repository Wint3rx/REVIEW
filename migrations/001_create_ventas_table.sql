-- ========================================
-- MIGRACION SISTEMA POS v1.2.1
-- Nova Inventory Suite - Inventory Manager
-- ========================================

-- Crear tabla de ventas para el sistema POS
CREATE TABLE IF NOT EXISTS ventas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    producto_id TEXT NOT NULL,
    producto_nombre TEXT NOT NULL,
    cantidad INTEGER NOT NULL,
    precio_compra_at_time REAL NOT NULL,
    precio_venta_at_time REAL NOT NULL,
    total_venta REAL NOT NULL,
    utilidad_neta REAL NOT NULL,
    timestamp TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (producto_id) REFERENCES products(id)
);

-- Índices para optimizar queries de ventas
CREATE INDEX IF NOT EXISTS idx_ventas_producto_id ON ventas(producto_id);
CREATE INDEX IF NOT EXISTS idx_ventas_timestamp ON ventas(timestamp);

-- Índice adicional para reportes por fecha
CREATE INDEX IF NOT EXISTS idx_ventas_timestamp_desc ON ventas(timestamp DESC);

-- Vista para análisis de ventas por producto
CREATE VIEW IF NOT EXISTS v_ventas_por_producto AS
SELECT 
    p.id,
    p.name,
    p.category,
    COUNT(v.id) AS total_transacciones,
    SUM(v.cantidad) AS unidades_vendidas,
    SUM(v.total_venta) AS ingresos_totales,
    SUM(v.utilidad_neta) AS utilidad_total,
    AVG(v.precio_venta_at_time) AS precio_promedio,
    MAX(v.timestamp) AS ultima_venta
FROM products p
LEFT JOIN ventas v ON p.id = v.producto_id
GROUP BY p.id, p.name, p.category;

-- Vista para análisis de ventas por categoría
CREATE VIEW IF NOT EXISTS v_ventas_por_categoria AS
SELECT 
    p.category,
    COUNT(DISTINCT v.id) AS total_transacciones,
    SUM(v.cantidad) AS unidades_vendidas,
    SUM(v.total_venta) AS ingresos_totales,
    SUM(v.utilidad_neta) AS utilidad_total
FROM products p
LEFT JOIN ventas v ON p.id = v.producto_id
GROUP BY p.category;

-- Trigger para validar stock antes de venta (seguridad adicional)
CREATE TRIGGER IF NOT EXISTS validate_stock_before_sale
BEFORE INSERT ON ventas
FOR EACH ROW
BEGIN
    SELECT CASE
        WHEN (SELECT stock FROM products WHERE id = NEW.producto_id) < NEW.cantidad
        THEN RAISE(ABORT, 'Stock insuficiente para procesar la venta')
    END;
END;

-- Verificar que la tabla existe y tiene la estructura correcta
SELECT 'Migración completada exitosamente' AS status,
       (SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='ventas') AS tabla_ventas_creada,
       (SELECT COUNT(*) FROM sqlite_master WHERE type='index' AND name LIKE 'idx_ventas%') AS indices_creados,
       (SELECT COUNT(*) FROM sqlite_master WHERE type='view' AND name LIKE 'v_ventas%') AS vistas_creadas;
