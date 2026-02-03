import { useParams, useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { ArrowLeft, Package } from 'lucide-react'
import { productService } from '../services/api'
import LoadingSpinner from '../components/LoadingSpinner'
import Alert from '../components/Alert'

export default function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [alert, setAlert] = useState(null)

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('es-GT', {
      style: 'currency',
      currency: 'GTQ',
      currencyDisplay: 'symbol',
    }).format(value)
  }

  useEffect(() => {
    loadProduct()
  }, [id])

  const loadProduct = async () => {
    try {
      setLoading(true)
      const data = await productService.getById(id)
      setProduct(data)
    } catch (error) {
      setAlert({ type: 'error', message: `Error al cargar producto: ${error.message}` })
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <LoadingSpinner message="Cargando detalles del producto..." />
  }

  if (!product) {
    return (
      <div className="space-y-6">
        <Alert type="error" message="Producto no encontrado" />
        <button onClick={() => navigate('/')} className="btn-primary">
          <ArrowLeft className="w-5 h-5 mr-2" />
          Volver al Dashboard
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <button onClick={() => navigate('/')} className="btn-secondary">
        <ArrowLeft className="w-5 h-5 mr-2" />
        Volver
      </button>

      <div className="card p-8">
        <div className="flex items-start space-x-6">
          <div className="bg-primary-100 p-6 rounded-xl">
            <Package className="w-16 h-16 text-primary-600" />
          </div>

          <div className="flex-1">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">{product.name}</h1>
            <p className="text-lg text-gray-600 mb-4">ID: {product.id}</p>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-6">
              <div>
                <p className="text-sm text-gray-600">Categoría</p>
                <p className="text-lg font-semibold text-gray-900">{product.category}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Stock Actual</p>
                <p className="text-lg font-semibold text-gray-900">{product.stock}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Precio Compra</p>
                <p className="text-lg font-semibold text-gray-900">
                  {formatCurrency(product.precio_compra || product.price)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Precio Venta</p>
                <p className="text-lg font-semibold text-green-600">
                  {formatCurrency(product.precio_venta || (product.precio_compra || product.price) * 1.30)}
                </p>
                {!product.precio_venta && (
                  <p className="text-xs text-gray-500 mt-1">+30% automático</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6 pt-6 border-t border-gray-200">
              <div>
                <p className="text-sm text-gray-600">Valor Total Compra</p>
                <p className="text-xl font-bold text-gray-900">
                  {formatCurrency(product.stock * (product.precio_compra || product.price))}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Valor Total Venta</p>
                <p className="text-xl font-bold text-green-600">
                  {formatCurrency(product.stock * (product.precio_venta || (product.precio_compra || product.price) * 1.30))}
                </p>
              </div>
            </div>

            <div className="mt-6 pt-6 border-t border-gray-200">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Creado</p>
                  <p className="text-base text-gray-900">
                    {new Date(product.created_at).toLocaleString('es-ES')}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Última Actualización</p>
                  <p className="text-base text-gray-900">
                    {new Date(product.updated_at).toLocaleString('es-ES')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
