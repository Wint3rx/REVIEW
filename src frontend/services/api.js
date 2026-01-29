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

export const backupService = {
  // Trigger manual backup
  trigger: async () => {
    const { data } = await api.post('/backup/trigger')
    return data
  },
}

export default api
