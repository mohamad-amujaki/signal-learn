import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { getAccessToken, getCurrentUser, logout } from '../lib/auth'
import { SessionReview } from '../components/teacher/SessionReview'
import { Button } from '../components/ui/button'
import { Toaster } from '../components/ui/toast'

export const Route = createFileRoute('/teacher/session/$id/review')({
  component: ReviewPage,
})

function ReviewPage() {
  const { id } = Route.useParams()
  const router = useRouter()
  const [checked, setChecked] = useState(false)
  const user = getCurrentUser()

  useEffect(() => {
    if (!getAccessToken()) {
      router.navigate({ to: '/login' })
      return
    }
    setChecked(true)
  }, [router])

  if (!checked) return <div className="p-8 text-sm text-body">Loading…</div>

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b border-line bg-paper">
        <div className="flex h-14 w-full items-center justify-between px-4 sm:px-6 lg:px-8">
          <span className="font-bold text-ink">Signal-Learn</span>
          <div className="flex items-center gap-3">
            {user?.name && <span className="text-sm text-body">{user.name}</span>}
            <Button variant="ghost" size="sm" onClick={logout}>Logout</Button>
          </div>
        </div>
      </header>
      <main className="w-full px-4 py-8 sm:px-6 lg:px-8">
        <Link to="/teacher/dashboard" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-body transition-colors hover:text-ink">
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" aria-hidden="true"><path d="M10.5 3.5 6 8l4.5 4.5" /><path d="M6.5 8H14" /></svg>
          Kembali ke dashboard
        </Link>
        <SessionReview sessionId={id} />
      </main>
      <Toaster />
    </div>
  )
}
