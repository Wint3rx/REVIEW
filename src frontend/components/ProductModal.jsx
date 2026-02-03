import { useState } from 'react'
import { X } from 'lucide-react'

export default function ProductModal({ product, onClose, onSave }) {
  const [formData, setFormData] = useState(
    product || {
      id: '',
      name: '',
      category: '',
      stock: 0,
      precio_compra: 0,
      precio_venta: null,
    }
  )
  const [errors, setErrors] = useState({})

  const isEditMode = !!product

  const handleChange = (e) => {
    const { name, value, type } = e.target
    let processedValue = value
    
    if (type === 'number') {
      // Para precio_venta, permitir que esté vacío (null)
      if (name === 'precio_venta' && value === '') {
        processedValue = null
      } else {
        processedValue = parseFloat(value) || 0
      }
    }
    
    setFormData((prev) => ({
      ...prev,
      [name]: processedValue,
    }))
    // Clear error for this field
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }))
    }
  }

  const validate = () => {
    const newErrors = {}

    if (!isEditMode && !formData.id.trim()) {
      newErrors.id = 'El ID es requerido'
    } else if (!isEditMode && !/^[a-zA-Z0-9_-]+$/.test(formData.id)) {
      newErrors.id = 'El ID solo puede contener letras, números, guiones y guiones bajos'
    }

    if (!formData.name.trim()) {
      newErrors.name = 'El nombre es requerido'
    }

    if (!formData.category.trim()) {
      newErrors.category = 'La categoría es requerida'
    }

    if (!isEditMode && formData.stock < 0) {
      newErrors.stock = 'El stock no puede ser negativo'
    }

    if (formData.precio_compra <= 0) {
      newErrors.precio_compra = 'El precio de compra debe ser mayor a 0'
    }

    if (formData.precio_venta && formData.precio_venta <= 0) {
      newErrors.precio_venta = 'El precio de venta debe ser mayor a 0'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (validate()) {
      // Limpiar precio_venta si está vacío o es null
      const dataToSave = { ...formData }
      if (!dataToSave.precio_venta || dataToSave.precio_venta === '') {
        dataToSave.precio_venta = null
      }
      onSave(dataToSave)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-900">
            {isEditMode ? 'Editar Producto' : 'Nuevo Producto'}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              ID del Producto *
            </label>
            <input
              type="text"
              name="id"
              value={formData.id}
              onChange={handleChange}
              disabled={isEditMode}
              className="input-field"
              placeholder="Ej: PROD-001"
            />
            {errors.id && (
              <p className="mt-1 text-sm text-red-600">{errors.id}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Nombre *
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              className="input-field"
              placeholder="Nombre del producto"
            />
            {errors.name && (
              <p className="mt-1 text-sm text-red-600">{errors.name}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Categoría *
            </label>
            <input
              type="text"
              name="category"
              value={formData.category}
              onChange={handleChange}
              className="input-field"
              placeholder="Ej: Electrónica, Ropa, Alimentos"
            />
            {errors.category && (
              <p className="mt-1 text-sm text-red-600">{errors.category}</p>
            )}
          </div>

          {!isEditMode && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Stock Inicial
              </label>
              <input
                type="number"
                name="stock"
                value={formData.stock}
                onChange={handleChange}
                className="input-field"
                min="0"
              />
              {errors.stock && (
                <p className="mt-1 text-sm text-red-600">{errors.stock}</p>
              )}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Precio de Compra (Q) *
            </label>
            <input
              type="number"
              name="precio_compra"
              value={formData.precio_compra}
              onChange={handleChange}
              className="input-field"
              step="0.01"
              min="0"
            />
            {errors.precio_compra && (
              <p className="mt-1 text-sm text-red-600">{errors.precio_compra}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Precio de Venta (Q)
            </label>
            <input
              type="number"
              name="precio_venta"
              value={formData.precio_venta || ''}
              onChange={handleChange}
              className="input-field"
              step="0.01"
              min="0"
              placeholder="Opcional"
            />
            <p className="mt-1 text-xs text-gray-500">
              Si se deja vacío, se aplicará el margen de ganancia automático (30%)
            </p>
            {errors.precio_venta && (
              <p className="mt-1 text-sm text-red-600">{errors.precio_venta}</p>
            )}
          </div>

          <div className="flex space-x-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary flex-1"
            >
              Cancelar
            </button>
            <button type="submit" className="btn-primary flex-1">
              {isEditMode ? 'Guardar Cambios' : 'Crear Producto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
