import { useMemo } from 'react'
import { Package, DollarSign, TrendingUp, AlertTriangle } from 'lucide-react'

export default function FinancialDashboard({ estadisticas, onLowStockClick }) {
  const formatCurrency = (value) => {
    return new Intl.NumberFormat('es-GT', {
      style: 'currency',
      currency: 'GTQ',
      currencyDisplay: 'symbol',
    }).format(value)
  }

  const cards = useMemo(() => [
    {
      title: 'Valor Total Inventario',
      subtitle: 'Precio de Compra',
      value: estadisticas?.valor_total_inventario_compra || 0,
      icon: Package,
      color: 'blue',
      gradient: 'from-blue-500 to-blue-600',
    },
    {
      title: 'Valorización de Venta',
      subtitle: 'Precio de Mercado',
      value: estadisticas?.valor_total_inventario_venta || 0,
      icon: DollarSign,
      color: 'indigo',
      gradient: 'from-indigo-500 to-indigo-600',
    },
    {
      title: 'Ganancia Estimada',
      subtitle: 'Utilidad Potencial',
      value: estadisticas?.ganancia_estimada || 0,
      icon: TrendingUp,
      color: 'green',
      gradient: 'from-green-500 to-green-600',
    },
    {
      title: 'Alertas de Stock',
      subtitle: `${estadisticas?.productos_stock_bajo || 0} productos < 5 unidades`,
      value: estadisticas?.productos_stock_bajo || 0,
      icon: AlertTriangle,
      color: 'orange',
      gradient: 'from-orange-500 to-orange-600',
      isCount: true,
    },
  ], [estadisticas])

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {cards.map((card, index) => {
        const Icon = card.icon
        const isAlert = card.color === 'orange'
        const hasAlert = card.value > 0 && isAlert

        return (
          <div
            key={index}
            role={isAlert ? 'button' : undefined}
            tabIndex={isAlert ? 0 : undefined}
            onClick={isAlert ? onLowStockClick : undefined}
            onKeyDown={
              isAlert
                ? (event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      onLowStockClick?.()
                    }
                  }
                : undefined
            }
            className={`relative overflow-hidden rounded-xl shadow-lg border transition-all duration-300 hover:shadow-xl hover:scale-105 ${
              isAlert ? 'cursor-pointer focus:outline-none focus:ring-2 focus:ring-orange-400' : ''
            } ${
              hasAlert 
                ? 'border-orange-300 bg-orange-50' 
                : 'border-gray-200 bg-white'
            }`}
          >
            {/* Gradient background */}
            <div className={`absolute inset-0 bg-gradient-to-br ${card.gradient} opacity-5`} />
            
            {/* Content */}
            <div className="relative p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <p className={`text-sm font-medium ${
                    hasAlert ? 'text-orange-700' : 'text-gray-600'
                  }`}>
                    {card.title}
                  </p>
                  <p className={`text-xs mt-1 ${
                    hasAlert ? 'text-orange-600' : 'text-gray-500'
                  }`}>
                    {card.subtitle}
                  </p>
                </div>
                <div className={`p-3 rounded-lg bg-gradient-to-br ${card.gradient} ${
                  hasAlert ? 'animate-pulse' : ''
                }`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
              </div>
              
              <div className={`text-3xl font-bold ${
                hasAlert ? 'text-orange-900' : 'text-gray-900'
              }`}>
                {card.isCount ? card.value : formatCurrency(card.value)}
              </div>

              {/* Progress bar for percentage */}
              {card.color === 'green' && estadisticas && (
                <div className="mt-4">
                  <div className="flex justify-between text-xs text-gray-600 mb-1">
                    <span>Margen</span>
                    <span>
                      {((estadisticas.ganancia_estimada / estadisticas.valor_total_inventario_compra) * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-gradient-to-r from-green-500 to-green-600 h-2 rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(
                          (estadisticas.ganancia_estimada / estadisticas.valor_total_inventario_compra) * 100,
                          100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Alert indicator */}
              {hasAlert && (
                <div className="mt-3 flex items-center text-orange-700 text-xs font-medium">
                  <div className="w-2 h-2 bg-orange-500 rounded-full mr-2 animate-pulse" />
                  Requiere atención
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
