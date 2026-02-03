import { useState, useEffect } from 'react'
import { X, ShoppingCart, Plus, Minus, Trash2, CreditCard, CheckCircle, AlertTriangle } from 'lucide-react'
import { productService, ventasService } from '../services/api'

export default function POSModal({ isOpen, onClose, onSaleComplete }) {
  const [productos, setProductos] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [carrito, setCarrito] = useState([])
  const [loading, setLoading] = useState(false)
  const [procesando, setProcesando] = useState(false)
  const [mensaje, setMensaje] = useState(null)

  useEffect(() => {
    if (isOpen) {
      loadProductos()
      setCarrito([])
      setMensaje(null)
    }
  }, [isOpen])

  const loadProductos = async () => {
    try {
      setLoading(true)
      const response = await productService.getAll()
      setProductos(Array.isArray(response) ? response : [])
    } catch (error) {
      console.error('Error loading products:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('es-GT', {
      style: 'currency',
      currency: 'GTQ',
      currencyDisplay: 'symbol',
    }).format(value)
  }

  const productosFiltrados = productos.filter((p) => {
    const term = searchTerm.toLowerCase()
    const id = String(p.id || '').toLowerCase()
    const name = String(p.name || '').toLowerCase()
    return id.includes(term) || name.includes(term)
  })

  const agregarAlCarrito = (producto) => {
    const itemExistente = carrito.find((item) => item.producto.id === producto.id)
    
    if (itemExistente) {
      if (itemExistente.cantidad >= producto.stock) {
        setMensaje({
          type: 'error',
          text: `Stock insuficiente. Disponible: ${producto.stock}`,
        })
        return
      }
      setCarrito(
        carrito.map((item) =>
          item.producto.id === producto.id
            ? { ...item, cantidad: item.cantidad + 1 }
            : item
        )
      )
    } else {
      if (producto.stock < 1) {
        setMensaje({
          type: 'error',
          text: 'Producto sin stock',
        })
        return
      }
      setCarrito([...carrito, { producto, cantidad: 1 }])
    }
    setMensaje(null)
  }

  const modificarCantidad = (productoId, delta) => {
    const item = carrito.find((i) => i.producto.id === productoId)
    const nuevaCantidad = item.cantidad + delta

    if (nuevaCantidad < 1) {
      eliminarDelCarrito(productoId)
      return
    }

    if (nuevaCantidad > item.producto.stock) {
      setMensaje({
        type: 'error',
        text: `Stock insuficiente. Disponible: ${item.producto.stock}`,
      })
      return
    }

    setCarrito(
      carrito.map((i) =>
        i.producto.id === productoId ? { ...i, cantidad: nuevaCantidad } : i
      )
    )
    setMensaje(null)
  }

  const eliminarDelCarrito = (productoId) => {
    setCarrito(carrito.filter((item) => item.producto.id !== productoId))
  }

  const calcularPrecioVenta = (producto) => {
    return producto.precio_venta || producto.precio_compra * 1.3
  }

  const calcularTotal = () => {
    return carrito.reduce((total, item) => {
      return total + calcularPrecioVenta(item.producto) * item.cantidad
    }, 0)
  }

  const procesarVenta = async () => {
    if (carrito.length === 0) {
      setMensaje({
        type: 'error',
        text: 'El carrito está vacío',
      })
      return
    }

    setProcesando(true)
    setMensaje(null)

    try {
      const alertasStockBajo = []

      for (const item of carrito) {
        const response = await ventasService.procesar({
          producto_id: item.producto.id,
          cantidad: item.cantidad,
        })

        if (response.success && response.data.stock_bajo) {
          alertasStockBajo.push({
            producto: item.producto.name,
            stock: response.data.stock_restante,
          })
        }
      }

      setMensaje({
        type: 'success',
        text: `¡Venta procesada exitosamente! Total: ${formatCurrency(calcularTotal())}`,
        alertas: alertasStockBajo,
      })

      setTimeout(() => {
        setCarrito([])
        if (onSaleComplete) {
          onSaleComplete()
        }
        onClose()
      }, 3000)
    } catch (error) {
      setMensaje({
        type: 'error',
        text: error.response?.data?.message || 'Error al procesar la venta',
      })
    } finally {
      setProcesando(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <ShoppingCart className="w-6 h-6" />
            <h2 className="text-xl font-bold">Punto de Venta (POS)</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-indigo-500 rounded-lg transition-colors"
            disabled={procesando}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-hidden flex">
          {/* Products Panel */}
          <div className="w-3/5 border-r border-gray-200 p-6 overflow-y-auto">
            <div className="mb-4">
              <input
                type="text"
                placeholder="Buscar por ID o nombre..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>

            {loading ? (
              <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {productosFiltrados.map((producto) => (
                  <button
                    key={producto.id}
                    onClick={() => agregarAlCarrito(producto)}
                    disabled={producto.stock < 1 || procesando}
                    className={`p-4 text-left border rounded-lg transition-all ${
                      producto.stock < 1
                        ? 'bg-gray-100 opacity-50 cursor-not-allowed'
                        : 'bg-white hover:bg-indigo-50 hover:border-indigo-300 hover:shadow-md'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className="font-mono text-xs text-gray-500">{producto.id}</span>
                      <span
                        className={`text-xs px-2 py-1 rounded ${
                          producto.stock < 5
                            ? 'bg-red-100 text-red-700'
                            : 'bg-green-100 text-green-700'
                        }`}
                      >
                        Stock: {producto.stock}
                      </span>
                    </div>
                    <h3 className="font-semibold text-sm mb-1 line-clamp-2">{producto.name}</h3>
                    <p className="text-xs text-gray-600 mb-2">{producto.category}</p>
                    <p className="text-lg font-bold text-indigo-600">
                      {formatCurrency(calcularPrecioVenta(producto))}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Cart Panel */}
          <div className="w-2/5 bg-gray-50 p-6 flex flex-col">
            <h3 className="text-lg font-bold mb-4 flex items-center">
              <ShoppingCart className="w-5 h-5 mr-2" />
              Carrito ({carrito.length})
            </h3>

            <div className="flex-1 overflow-y-auto mb-4">
              {carrito.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-400">
                  <ShoppingCart className="w-16 h-16 mb-2" />
                  <p>Carrito vacío</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {carrito.map((item) => (
                    <div key={item.producto.id} className="bg-white p-4 rounded-lg shadow-sm">
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex-1">
                          <h4 className="font-semibold text-sm">{item.producto.name}</h4>
                          <p className="text-xs text-gray-500">{item.producto.id}</p>
                        </div>
                        <button
                          onClick={() => eliminarDelCarrito(item.producto.id)}
                          className="text-red-500 hover:text-red-700 p-1"
                          disabled={procesando}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => modificarCantidad(item.producto.id, -1)}
                            className="p-1 bg-gray-200 rounded hover:bg-gray-300"
                            disabled={procesando}
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-8 text-center font-semibold">{item.cantidad}</span>
                          <button
                            onClick={() => modificarCantidad(item.producto.id, 1)}
                            className="p-1 bg-indigo-500 text-white rounded hover:bg-indigo-600"
                            disabled={procesando}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-gray-500">
                            {formatCurrency(calcularPrecioVenta(item.producto))} c/u
                          </p>
                          <p className="font-bold text-indigo-600">
                            {formatCurrency(calcularPrecioVenta(item.producto) * item.cantidad)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Messages */}
            {mensaje && (
              <div
                className={`mb-4 p-3 rounded-lg ${
                  mensaje.type === 'success'
                    ? 'bg-green-100 text-green-800 border border-green-300'
                    : 'bg-red-100 text-red-800 border border-red-300'
                }`}
              >
                <div className="flex items-start">
                  {mensaje.type === 'success' ? (
                    <CheckCircle className="w-5 h-5 mr-2 flex-shrink-0" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 mr-2 flex-shrink-0" />
                  )}
                  <div className="flex-1">
                    <p className="text-sm font-medium">{mensaje.text}</p>
                    {mensaje.alertas && mensaje.alertas.length > 0 && (
                      <div className="mt-2 text-xs">
                        <p className="font-semibold">Alertas de Stock Bajo:</p>
                        {mensaje.alertas.map((alerta, idx) => (
                          <p key={idx}>
                            • {alerta.producto}: {alerta.stock} unidades restantes
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Total and Checkout */}
            <div className="border-t border-gray-300 pt-4">
              <div className="flex justify-between items-center mb-4">
                <span className="text-lg font-semibold">TOTAL:</span>
                <span className="text-2xl font-bold text-indigo-600">
                  {formatCurrency(calcularTotal())}
                </span>
              </div>

              <button
                onClick={procesarVenta}
                disabled={carrito.length === 0 || procesando}
                className={`w-full py-3 rounded-lg font-bold flex items-center justify-center space-x-2 transition-all ${
                  carrito.length === 0 || procesando
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white hover:from-indigo-700 hover:to-indigo-800 shadow-lg hover:shadow-xl'
                }`}
              >
                {procesando ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                    <span>Procesando...</span>
                  </>
                ) : (
                  <>
                    <CreditCard className="w-5 h-5" />
                    <span>Procesar Venta</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
