import { useState, useMemo } from 'react'
import { TrendingUp, TrendingDown, RefreshCw } from 'lucide-react'

const MARGEN_GANANCIA = 1.30 // 30% de ganancia

export default function TotalCard({ products }) {
  const [viewMode, setViewMode] = useState('compra') // 'compra' o 'venta'
  const [isAnimating, setIsAnimating] = useState(false)

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('es-GT', {
      style: 'currency',
      currency: 'GTQ',
      currencyDisplay: 'symbol',
    }).format(value)
  }

  // Calcular totales usando useMemo para optimizar rendimiento
  const totales = useMemo(() => {
    const totalCompra = products.reduce((sum, product) => {
      const precioCompra = product.precio_compra || product.price || 0
      return sum + (product.stock * precioCompra)
    }, 0)

    const totalVenta = products.reduce((sum, product) => {
      // Usar precio_venta si existe, sino calcular con margen
      const precioCompra = product.precio_compra || product.price || 0
      const precioVenta = product.precio_venta || (precioCompra * MARGEN_GANANCIA)
      return sum + (product.stock * precioVenta)
    }, 0)

    return { totalCompra, totalVenta }
  }, [products])

  const handleToggle = () => {
    setIsAnimating(true)
    setTimeout(() => {
      setViewMode((prev) => (prev === 'compra' ? 'venta' : 'compra'))
      setIsAnimating(false)
    }, 150)
  }

  const currentTotal = viewMode === 'compra' ? totales.totalCompra : totales.totalVenta
  const Icon = viewMode === 'compra' ? TrendingDown : TrendingUp
  const iconColor = viewMode === 'compra' ? 'text-orange-500' : 'text-green-500'
  const bgColor = viewMode === 'compra' ? 'bg-orange-50' : 'bg-green-50'
  const hoverBgColor = viewMode === 'compra' ? 'hover:bg-orange-100' : 'hover:bg-green-100'

  return (
    <button
      onClick={handleToggle}
      className={`card p-6 w-full transition-all duration-300 transform ${bgColor} ${hoverBgColor} hover:shadow-lg hover:scale-105 active:scale-95 cursor-pointer`}
    >
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <p className="text-sm font-medium text-gray-600">
              {viewMode === 'compra' ? 'Valor Total de Compra' : 'Valor Total de Venta'}
            </p>
            <RefreshCw className="w-4 h-4 text-gray-400" />
          </div>
          <p
            className={`text-3xl font-bold text-gray-900 transition-all duration-300 ${
              isAnimating ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
            }`}
          >
            {formatCurrency(currentTotal)}
          </p>
        </div>
        <Icon className={`w-12 h-12 ${iconColor} transition-transform duration-300`} />
      </div>

      <div className="mt-4 pt-4 border-t border-gray-200">
        <p className="text-xs text-gray-500 text-center">
          Haz clic para alternar entre compra y venta
        </p>
      </div>
    </button>
  )
}
