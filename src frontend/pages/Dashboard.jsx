import { useState, useEffect } from 'react'
import {
  Plus,
  Search,
  RefreshCw,
  FileSpreadsheet,
  Package,
  TrendingUp,
  DollarSign,
  AlertTriangle,
  ShoppingCart,
  ChevronDown,
} from 'lucide-react'
import { productService, exportService, estadisticasService } from '../services/api'
import ProductTable from '../components/ProductTable'
import ProductModal from '../components/ProductModal'
import StockModal from '../components/StockModal'
import LoadingSpinner from '../components/LoadingSpinner'
import Alert from '../components/Alert'
import TotalCard from '../components/TotalCard'
import FinancialDashboard from '../components/FinancialDashboard'
import POSModal from '../components/POSModal'

export default function Dashboard() {
  const [products, setProducts] = useState([])
  const [filteredProducts, setFilteredProducts] = useState([])
  const [estadisticas, setEstadisticas] = useState(null)
  const [loading, setLoading] = useState(true)
  const [exportLoading, setExportLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [alert, setAlert] = useState(null)
  const [showExportMenu, setShowExportMenu] = useState(false)
  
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
  const [showPOSModal, setShowPOSModal] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [stockModalType, setStockModalType] = useState('add')
  const [showLowStockModal, setShowLowStockModal] = useState(false)
  const [showCategoryModal, setShowCategoryModal] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState(null)

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    await Promise.all([loadProducts(), loadEstadisticas()])
  }

  const loadEstadisticas = async () => {
    try {
      const data = await estadisticasService.getEstadisticas()
      setEstadisticas(data)
    } catch (error) {
      console.error('Error al cargar estadísticas:', error)
    }
  }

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

  const handleExport = async (tipo) => {
    try {
      setExportLoading(true)
      setShowExportMenu(false)
      const result = await exportService.downloadExcel(tipo)
      showAlert('success', `Reporte exportado exitosamente: ${result.filename}`)
    } catch (error) {
      showAlert('error', `Error al exportar inventario: ${error.message}`)
    } finally {
      setExportLoading(false)
    }
  }

  // Calculate statistics
  const lowStockProducts = products.filter((p) => p.stock < 5)
  const categories = Array.from(new Set(products.map((p) => p.category))).sort()
  const categoryProducts = selectedCategory
    ? products.filter((p) => p.category === selectedCategory)
    : []

  const stats = {
    totalProducts: products.length,
    totalStock: products.reduce((sum, p) => sum + p.stock, 0),
    totalValue: products.reduce((sum, p) => sum + p.stock * p.price, 0),
    lowStock: lowStockProducts.length,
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

      {/* Financial Dashboard */}
      <FinancialDashboard 
        estadisticas={estadisticas} 
        onLowStockClick={() => setShowLowStockModal(true)}
      />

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
            <button
              onClick={() => setShowCategoryModal(true)}
              className="btn-secondary flex items-center space-x-2"
            >
              <Package className="w-5 h-5" />
              <span>Productos</span>
            </button>

            {/* POS Button */}
            <button
              onClick={() => setShowPOSModal(true)}
              className="btn-primary flex items-center space-x-2"
            >
              <ShoppingCart className="w-5 h-5" />
              <span>Punto de Venta</span>
            </button>

            {/* Export Dropdown */}
            <div className="relative">
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
                disabled={exportLoading}
                className="btn-secondary flex items-center space-x-2"
              >
                <FileSpreadsheet className={`w-5 h-5 ${exportLoading ? 'animate-pulse' : ''}`} />
                <span>{exportLoading ? 'Exportando...' : 'Exportar'}</span>
                <ChevronDown className="w-4 h-4" />
              </button>

              {showExportMenu && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-lg border border-gray-200 z-10">
                  <div className="py-1">
                    <button
                      onClick={() => handleExport('inventario')}
                      className="w-full text-left px-4 py-2 hover:bg-gray-100 flex items-center space-x-2"
                    >
                      <Package className="w-4 h-4 text-blue-600" />
                      <span>Inventario Actual</span>
                    </button>
                    <button
                      onClick={() => handleExport('ventas')}
                      className="w-full text-left px-4 py-2 hover:bg-gray-100 flex items-center space-x-2"
                    >
                      <TrendingUp className="w-4 h-4 text-green-600" />
                      <span>Historial de Ventas</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button onClick={loadData} className="btn-secondary">
              <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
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

      {/* POS Modal */}
      <POSModal 
        isOpen={showPOSModal} 
        onClose={() => setShowPOSModal(false)}
        onSaleComplete={loadData}
      />

      {showLowStockModal && (
        <div className="fixed inset-0 w-screen h-screen bg-black/60 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full mx-4">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Productos con Stock Bajo</h2>
              <button
                onClick={() => setShowLowStockModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>
            <div className="p-6">
              {lowStockProducts.length === 0 ? (
                <p className="text-gray-600">No hay productos con stock bajo.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">ID</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Producto</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Stock</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {lowStockProducts.map((p) => (
                        <tr key={p.id}>
                          <td className="px-4 py-2 text-sm text-gray-900">{p.id}</td>
                          <td className="px-4 py-2 text-sm text-gray-900">{p.name}</td>
                          <td className="px-4 py-2 text-sm text-gray-900">{p.stock}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showCategoryModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full mx-4">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Categorías</h2>
              <button
                onClick={() => {
                  setShowCategoryModal(false)
                  setSelectedCategory(null)
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-4 py-2 rounded-lg border text-left transition-colors ${
                      selectedCategory === cat
                        ? 'border-primary-500 bg-primary-50 text-primary-700'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {selectedCategory && (
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-3">
                    Productos en: {selectedCategory}
                  </h3>
                  {categoryProducts.length === 0 ? (
                    <p className="text-gray-600">No hay productos en esta categoría.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">ID</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Producto</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Stock</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {categoryProducts.map((p) => (
                            <tr key={p.id}>
                              <td className="px-4 py-2 text-sm text-gray-900">{p.id}</td>
                              <td className="px-4 py-2 text-sm text-gray-900">{p.name}</td>
                              <td className="px-4 py-2 text-sm text-gray-900">{p.stock}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
