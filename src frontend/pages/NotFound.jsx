import { useNavigate } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'

export default function NotFound() {
  const navigate = useNavigate()

  return (
    <div className="flex flex-col items-center justify-center py-24">
      <AlertTriangle className="w-24 h-24 text-gray-400 mb-6" />
      <h1 className="text-4xl font-bold text-gray-900 mb-2">404</h1>
      <p className="text-xl text-gray-600 mb-8">Página no encontrada</p>
      <button onClick={() => navigate('/')} className="btn-primary">
        Volver al Dashboard
      </button>
    </div>
  )
}
