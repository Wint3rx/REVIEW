import { useState } from 'react'
import { X } from 'lucide-react'

export default function StockModal({ product, type, onClose, onSave }) {
  const [quantity, setQuantity] = useState(1)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  const isAdd = type === 'add'
  const title = isAdd ? 'Agregar Stock' : 'Remover Stock'
  const maxQuantity = isAdd ? 999999 : product.stock

  const handleSubmit = (e) => {
    e.preventDefault()

    if (quantity <= 0) {
      setError('La cantidad debe ser mayor a 0')
      return
    }

    if (!isAdd && quantity > maxQuantity) {
      setError(`No puede remover más de ${maxQuantity} unidades`)
      return
    }

    onSave(quantity, reason)
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-900">{title}</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-gray-50 rounded-lg p-4 space-y-1">
            <p className="text-sm font-medium text-gray-700">Producto</p>
            <p className="text-lg font-bold text-gray-900">{product.name}</p>
            <p className="text-sm text-gray-600">ID: {product.id}</p>
            <p className="text-sm text-gray-600">
              Stock actual: <span className="font-semibold">{product.stock}</span>
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Cantidad *
            </label>
            <input
              type="number"
              value={quantity}
              onChange={(e) => {
                setQuantity(parseInt(e.target.value) || 0)
                setError('')
              }}
              className="input-field"
              min="1"
              max={maxQuantity}
            />
            {!isAdd && (
              <p className="mt-1 text-xs text-gray-500">
                Máximo disponible: {maxQuantity}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Motivo (opcional)
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="input-field resize-none"
              rows="3"
              placeholder="Ej: Compra de mercancía, Venta al cliente, etc."
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <p className="text-sm text-blue-800">
              Nuevo stock: <span className="font-bold">
                {isAdd ? product.stock + quantity : product.stock - quantity}
              </span>
            </p>
          </div>

          <div className="flex space-x-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary flex-1"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={isAdd ? 'btn-primary flex-1' : 'btn-danger flex-1'}
            >
              {isAdd ? 'Agregar' : 'Remover'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
