import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.error || error.message || 'An error occurred'
    return Promise.reject(new Error(message))
  }
)

export const productService = {
  // Get all products
  getAll: async () => {
    const { data } = await api.get('/products')
    return data.data
  },

  // Get single product
  getById: async (id) => {
    const { data } = await api.get(`/products/${id}`)
    return data.data
  },

  // Create product
  create: async (productData) => {
    const { data } = await api.post('/products', productData)
    return data.data
  },

  // Update product
  update: async (id, productData) => {
    const { data } = await api.put(`/products/${id}`, productData)
    return data.data
  },

  // Delete product
  delete: async (id) => {
    const { data } = await api.delete(`/products/${id}`)
    return data
  },

  // Search products
  search: async (query) => {
    const { data } = await api.get(`/products/search/${encodeURIComponent(query)}`)
    return data.data
  },

  // Add stock
  addStock: async (id, quantity, reason) => {
    const { data } = await api.post(`/products/${id}/stock/add`, { quantity, reason })
    return data.data
  },

  // Remove stock
  removeStock: async (id, quantity, reason) => {
    const { data } = await api.post(`/products/${id}/stock/remove`, { quantity, reason })
    return data.data
  },
}

export const exportService = {
  // Export inventory to Excel
  downloadExcel: async (tipo = 'inventario') => {
    const response = await axios.get(
      `${API_BASE_URL.replace('/api', '')}/api/inventory/export?tipo=${tipo}`,
      {
        responseType: 'blob',
        headers: {
          'Accept': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        },
      }
    )
    
    // Extract filename from Content-Disposition header
    const contentDisposition = response.headers['content-disposition']
    let filename = `Reporte_${new Date().toISOString().split('T')[0]}.xlsx`
    
    if (contentDisposition) {
      const filenameMatch = contentDisposition.match(/filename="(.+)"/)
      if (filenameMatch) {
        filename = filenameMatch[1]
      }
    }
    
    // Create download link
    const url = window.URL.createObjectURL(new Blob([response.data]))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', filename)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
    
    return { success: true, filename }
  },
}

export const ventasService = {
  // Procesar venta
  procesar: async (ventaData) => {
    const { data } = await api.post('/ventas', ventaData)
    return data
  },

  // Obtener historial de ventas
  getHistorial: async () => {
    const { data } = await api.get('/ventas/historial')
    return data.data
  },
}

export const estadisticasService = {
  // Obtener estadísticas financieras
  getEstadisticas: async () => {
    const { data } = await api.get('/estadisticas')
    return data.data
  },
}

export default api
