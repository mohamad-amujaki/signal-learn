import { createFileRoute } from '@tanstack/react-router'
import { useEffect } from 'react'

export const Route = createFileRoute('/login')({
  component: Login,
})

function Login() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const error = params.get('error')
    window.location.replace(`/?login=1${error ? `&error=${encodeURIComponent(error)}` : ''}`)
  }, [])

  return <div className="flex min-h-screen items-center justify-center text-sm text-gray-500">Membuka login…</div>
}
