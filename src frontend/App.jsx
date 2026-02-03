import { Routes, Route } from 'react-router-dom'
import { useEffect, useState } from 'react'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import ProductDetail from './pages/ProductDetail'
import NotFound from './pages/NotFound'
import ActivationScreen from './components/ActivationScreen'

function App() {
  const [isLicensed, setIsLicensed] = useState(false)
  const [licenseChecked, setLicenseChecked] = useState(false)

  useEffect(() => {
    const isTauri = Boolean(window.__TAURI__)
    if (!isTauri) {
      setIsLicensed(true)
      setLicenseChecked(true)
      return
    }

    const check = async () => {
      try {
        // Importación dinámica usando Function para evitar análisis estático
        const tauri = await Function('return import("@tauri-apps/api/tauri")')();
        const valid = await tauri.invoke('check_license')
        setIsLicensed(Boolean(valid))
      } catch {
        setIsLicensed(false)
      } finally {
        setLicenseChecked(true)
      }
    }

    check()
  }, [])

  if (!licenseChecked) {
    return null
  }

  if (!isLicensed) {
    return <ActivationScreen onActivated={() => setIsLicensed(true)} />
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/product/:id" element={<ProductDetail />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  )
}

export default App
