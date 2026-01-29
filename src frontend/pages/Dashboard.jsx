import { useState, useEffect } from 'react'
import {
  Plus,
  Search,
  RefreshCw,
  Download,
  Package,
  TrendingUp,
  DollarSign,
  AlertTriangle,
} from 'lucide-react'
import { productService, backupService } from '../services/api'
import ProductTable from '../components/ProductTable'
import ProductModal from '../components/ProductModal'
import StockModal from '../components/StockModal'
import LoadingSpinner from '../components/LoadingSpinner'
import Alert from '../components/Alert'

export default function Dashboard() {
  const [products, setProducts] = useState([])
  const [filteredProducts, setFilteredProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [alert, setAlert] = useState(null)
  
  const formatCurrency = (value) => {
    return new Intl.NumberFormat('es-GT', {
      style: 'currency',
      currency: 'GTQ',
      currencyDisplay: 'symbol',
    }).format(value)
  }
  
  // Modal states
  const [showProductModal, setShowProductModal] = useState(false)
  const [showStockModal, setShowStockModal] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [stockModalType, setStockModalType] = useState('add')

  useEffect(() => {
    loadProducts()
  }, [])

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredProducts(products)
    } else {
      const query = searchQuery.toLowerCase()
      const filtered = products.filter(
        (p) =>
          p.id.toLowerCase().includes(query) ||
          p.name.toLowerCase().includes(query) ||
          p.category.toLowerCase().includes(query)
      )
      setFilteredProducts(filtered)
    }
  }, [searchQuery, products])

  const loadProducts = async () => {
    try {
      setLoading(true)
      const data = await productService.getAll()
      setProducts(data)
      setFilteredProducts(data)
    } catch (error) {
      showAlert('error', `Error al cargar productos: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  const showAlert = (type, message) => {
    setAlert({ type, message })
    setTimeout(() => setAlert(null), 5000)
  }

  const handleCreateProduct = async (productData) => {
    try {
      await productService.create(productData)
      showAlert('success', 'Producto creado exitosamente')
      setShowProductModal(false)
      loadProducts()
    } catch (error) {
      showAlert('error', `Error al crear producto: ${error.message}`)
    }
  }

  const handleUpdateProduct = async (productData) => {
    try {
      await productService.update(selectedProduct.id, {
        name: productData.name,
        category: productData.category,
        price: productData.price,
      })
      showAlert('success', 'Producto actualizado exitosamente')
      setShowProductModal(false)
      setSelectedProduct(null)
      loadProducts()
    } catch (error) {
      showAlert('error', `Error al actualizar producto: ${error.message}`)
    }
  }

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`¿Está seguro de eliminar el producto "${product.name}"?`)) {
      return
    }

    try {
      await productService.delete(product.id)
      showAlert('success', 'Producto eliminado exitosamente')
      loadProducts()
    } catch (error) {
      showAlert('error', `Error al eliminar producto: ${error.message}`)
    }
  }

  const handleStockChange = (product, type) => {
    setSelectedProduct(product)
    setStockModalType(type)
    setShowStockModal(true)
  }

  const handleSaveStock = async (quantity, reason) => {
    try {
      if (stockModalType === 'add') {
        await productService.addStock(selectedProduct.id, quantity, reason)
        showAlert('success', `Se agregaron ${quantity} unidades exitosamente`)
      } else {
        await productService.removeStock(selectedProduct.id, quantity, reason)
        showAlert('success', `Se removieron ${quantity} unidades exitosamente`)
      }
      setShowStockModal(false)
      setSelectedProduct(null)
      loadProducts()
    } catch (error) {
      showAlert('error', `Error al actualizar stock: ${error.message}`)
    }
  }

  const handleBackup = async () => {
    try {
      await backupService.trigger()
      showAlert('success', 'Backup generado y enviado por correo exitosamente')
    } catch (error) {
      showAlert('error', `Error al generar backup: ${error.message}`)
    }
  }

  // Calculate statistics
  const stats = {
    totalProducts: products.length,
    totalStock: products.reduce((sum, p) => sum + p.stock, 0),
    totalValue: products.reduce((sum, p) => sum + p.stock * p.price, 0),
    lowStock: products.filter((p) => p.stock < 10).length,
  }

  if (loading) {
    return <LoadingSpinner message="Cargando inventario..." />
  }

  return (
    <div className="space-y-6">
      {/* Alert */}
      {alert && (
        <Alert
          type={alert.type}
          message={alert.message}
          onClose={() => setAlert(null)}
        />
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Productos</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalProducts}</p>
            </div>
            <Package className="w-12 h-12 text-primary-500" />
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Stock</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalStock}</p>
            </div>
            <TrendingUp className="w-12 h-12 text-green-500" />
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Valor Total</p>
              <p className="text-2xl font-bold text-gray-900">
                {formatCurrency(stats.totalValue)}
              </p>
            </div>
            <DollarSign className="w-12 h-12 text-blue-500" />
          </div>
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Stock Bajo</p>
              <p className="text-2xl font-bold text-gray-900">{stats.lowStock}</p>
            </div>
            <AlertTriangle className="w-12 h-12 text-yellow-500" />
          </div>
        </div>
      </div>

      {/* Actions Bar */}
      <div className="card p-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0">
          <div className="flex-1 max-w-md">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Buscar por ID, nombre o categoría..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input-field pl-10"
              />
            </div>
          </div>

          <div className="flex space-x-3">
            <button onClick={loadProducts} className="btn-secondary">
              <RefreshCw className="w-5 h-5 mr-2" />
              Actualizar
            </button>
            <button onClick={handleBackup} className="btn-secondary">
              <Download className="w-5 h-5 mr-2" />
              Backup
            </button>
            <button
              onClick={() => {
                setSelectedProduct(null)
                setShowProductModal(true)
              }}
              className="btn-primary"
            >
              <Plus className="w-5 h-5 mr-2" />
              Nuevo Producto
            </button>
          </div>
        </div>
      </div>

      {/* Products Table */}
      <ProductTable
        products={filteredProducts}
        onEdit={(product) => {
          setSelectedProduct(product)
          setShowProductModal(true)
        }}
        onDelete={handleDeleteProduct}
        onStockChange={handleStockChange}
      />

      {/* Modals */}
      {showProductModal && (
        <ProductModal
          product={selectedProduct}
          onClose={() => {
            setShowProductModal(false)
            setSelectedProduct(null)
          }}
          onSave={selectedProduct ? handleUpdateProduct : handleCreateProduct}
        />
      )}

      {showStockModal && (
        <StockModal
          product={selectedProduct}
          type={stockModalType}
          onClose={() => {
            setShowStockModal(false)
            setSelectedProduct(null)
          }}
          onSave={handleSaveStock}
        />
      )}
    </div>
  )
}
