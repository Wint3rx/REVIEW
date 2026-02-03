import { useEffect, useMemo, useState } from 'react'
import { Copy, UploadCloud, CheckCircle2, XCircle } from 'lucide-react'

const statusStyles = {
  valid: 'text-green-700 bg-green-50 border-green-200',
  invalid: 'text-red-700 bg-red-50 border-red-200',
  info: 'text-blue-700 bg-blue-50 border-blue-200',
}

export default function ActivationScreen({ onActivated }) {
  const [hwid, setHwid] = useState('')
  const [status, setStatus] = useState({ type: 'info', message: 'Carga tu licencia para activar.' })
  const [loading, setLoading] = useState(false)
  const [dragActive, setDragActive] = useState(false)

  useEffect(() => {
    const loadHwid = async () => {
      try {
        // Importación dinámica usando Function para evitar análisis estático
        const tauri = await Function('return import("@tauri-apps/api/tauri")')();
        const value = await tauri.invoke('get_hwid')
        setHwid(value)
      } catch (error) {
        setStatus({ type: 'invalid', message: 'No se pudo obtener el HWID' })
      }
    }

    loadHwid()
  }, [])

  const handleCopy = async () => {
    if (!hwid) return
    await navigator.clipboard.writeText(hwid)
    setStatus({ type: 'info', message: 'HWID copiado al portapapeles' })
  }

  const handleFile = async (file) => {
    if (!file) return
    setLoading(true)
    try {
      const content = await file.text()
      // Importación dinámica usando Function para evitar análisis estático
      const tauri = await Function('return import("@tauri-apps/api/tauri")')();
      const result = await tauri.invoke('activate_license', { license_content: content })

      if (result.valid) {
        setStatus({ type: 'valid', message: result.message || 'Licencia válida' })
        setTimeout(() => onActivated(), 500)
      } else {
        setStatus({ type: 'invalid', message: result.message || 'Licencia inválida' })
      }
    } catch (error) {
      setStatus({ type: 'invalid', message: 'Error al procesar la licencia' })
    } finally {
      setLoading(false)
    }
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragActive(false)
    const file = e.dataTransfer.files?.[0]
    handleFile(file)
  }

  const onDragOver = (e) => {
    e.preventDefault()
    setDragActive(true)
  }

  const onDragLeave = () => setDragActive(false)

  const statusIcon = useMemo(() => {
    if (status.type === 'valid') return <CheckCircle2 className="w-5 h-5" />
    if (status.type === 'invalid') return <XCircle className="w-5 h-5" />
    return null
  }, [status.type])

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 flex items-center justify-center p-6">
      <div className="max-w-3xl w-full bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
        <div className="p-8 border-b border-gray-200">
          <h1 className="text-2xl font-bold text-gray-900">Activación de Licencia</h1>
          <p className="text-sm text-gray-600 mt-2">
            Esta aplicación está protegida por licencia offline. Copia tu HWID y carga el archivo license.lic.
          </p>
        </div>

        <div className="p-8 space-y-6">
          <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500">HWID del equipo</p>
              <p className="text-sm font-mono text-gray-900 break-all">{hwid || 'Cargando...'}</p>
            </div>
            <button
              onClick={handleCopy}
              className="btn-secondary"
              disabled={!hwid}
            >
              <Copy className="w-4 h-4 mr-2" />
              Copiar
            </button>
          </div>

          <label
            onDrop={onDrop}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${
              dragActive ? 'border-primary-500 bg-primary-50' : 'border-gray-300'
            }`}
          >
            <UploadCloud className="w-10 h-10 text-primary-500" />
            <p className="text-sm text-gray-700 mt-2">
              Arrastra aquí tu archivo <span className="font-semibold">license.lic</span>
            </p>
            <p className="text-xs text-gray-500">o haz clic para seleccionarlo</p>
            <input
              type="file"
              accept=".lic"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </label>

          <div className={`flex items-center gap-2 border rounded-lg px-4 py-3 ${statusStyles[status.type]}`}>
            {statusIcon}
            <p className="text-sm font-medium">{status.message}</p>
          </div>

          {loading && (
            <div className="text-sm text-gray-600">Validando licencia...</div>
          )}
        </div>
      </div>
    </div>
  )
}
