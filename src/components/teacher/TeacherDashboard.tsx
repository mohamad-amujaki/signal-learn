import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { getCurrentUser, logout, apiFetch } from '../../lib/auth'
import { useDashboardStore } from '../../stores/dashboardStore'
import { usePolling } from '../../hooks/usePolling'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { useToast } from '../ui/toast'
import { StatusSummary } from './StatusSummary'
import { SessionTimer } from './SessionTimer'
import { CodeManagement } from './CodeManagement'
import { CreateCourseModal } from './CreateCourseModal'
import { ShareSessionPanel } from './ShareSessionPanel'
import { SessionList } from './SessionList'

interface SessionOption {
  session_id: string
  course_id: string
  course_title: string
  session_code: string
  is_active: boolean
  session_start_time: string | null
}

interface CourseOption {
  id: string
  title: string
  status: 'draft' | 'active' | 'completed'
  date: string
  duration_minutes: number
  session_code: string
}

export function TeacherDashboard() {
  const { error: showError, success: showSuccess } = useToast()
  const user = getCurrentUser()
  const navigate = useNavigate()

  const [sessions, setSessions] = useState<SessionOption[]>([])
  const [courses, setCourses] = useState<CourseOption[]>([])
  const [sessionsLoading, setSessionsLoading] = useState(true)
  const [coursesLoading, setCoursesLoading] = useState(true)
  const [createCourseOpen, setCreateCourseOpen] = useState(false)
  const [starting, setStarting] = useState(false)
  const [ending, setEnding] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [workspaceTab, setWorkspaceTab] = useState<'overview' | 'access'>('overview')

  const selectedSessionId = useDashboardStore((s) => s.selectedSessionId)
  const selectSession = useDashboardStore((s) => s.selectSession)
  const isPolling = useDashboardStore((s) => s.isPolling)
  const startPolling = useDashboardStore((s) => s.startPolling)
  const stopPolling = useDashboardStore((s) => s.stopPolling)
  const pollingError = useDashboardStore((s) => s.pollingError)
  const status = useDashboardStore((s) => selectedSessionId ? s.activeSessions.get(selectedSessionId) : undefined)

  const selected = sessions.find((s) => s.session_id === selectedSessionId) ?? null
  const hasWorkspaceData = sessions.length > 0 || courses.length > 0

  const { refresh } = usePolling(selected?.session_id ?? null, selected?.course_id ?? null, 3000)

  const loadSessions = async () => {
    try {
      const data = await apiFetch<{ data: SessionOption[] }>('/api/teacher/sessions', { cache: 'no-store' })
      const nextSessions = Array.isArray(data?.data) ? data.data : []
      setSessions(nextSessions)
      const active = nextSessions.find((s) => s.is_active)
      if (active && !selectedSessionId) {
        selectSession(active.session_id)
        startPolling()
      }
    } catch (e) {
      showError('Failed to load sessions', e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setSessionsLoading(false)
    }
  }

  const loadCourses = async () => {
    try {
      const data = await apiFetch<{ data: CourseOption[] }>('/api/courses?limit=50', { cache: 'no-store' })
      setCourses(Array.isArray(data?.data) ? data.data : [])
    } catch (e) {
      showError('Failed to load courses', e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setCoursesLoading(false)
    }
  }

  useEffect(() => {
    loadSessions()
    loadCourses()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const startCourse = async (courseId: string) => {
    setStarting(true)
    try {
      await apiFetch(`/api/courses/${courseId}/sessions/${crypto.randomUUID()}/start`, { method: 'POST' })
      showSuccess('Session started')
      await Promise.all([loadSessions(), loadCourses()])
    } catch (e) {
      showError('Failed to start session', e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setStarting(false)
    }
  }

  const createCourseAndStart = async (courseId: string, startNow: boolean) => {
    if (startNow) {
      await startCourse(courseId)
      return
    }
    await loadCourses()
    showSuccess('Course tersimpan', 'Mulai session saat kelas siap dimulai.')
  }

  const handleSelect = (value: string) => {
    const session = sessions.find((s) => s.session_id === value)
    selectSession(value)
    setWorkspaceTab('overview')
    if (session?.is_active) {
      startPolling()
    } else {
      stopPolling()
    }
  }

  const handleStart = async () => {
    if (!selected) return
    setStarting(true)
    try {
      const newSessionId = crypto.randomUUID()
      await apiFetch(`/api/courses/${selected.course_id}/sessions/${newSessionId}/start`, { method: 'POST' })
      showSuccess('Session started')
      await loadSessions()
    } catch (e) {
      showError('Failed to start session', e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setStarting(false)
    }
  }

  const handleEnd = async () => {
    if (!selected) return
    setEnding(true)
    try {
      await apiFetch(`/api/courses/${selected.course_id}/sessions/${selected.session_id}/end`, { method: 'POST' })
      showSuccess('Session ended')
      stopPolling()
      await loadSessions()
    } catch (e) {
      showError('Failed to end session', e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setEnding(false)
    }
  }

  const handleToggleMonitoring = () => {
    if (isPolling) stopPolling()
    else startPolling()
  }

  const handleReview = (sessionId: string) => {
    navigate({ to: '/teacher/session/$id/review', params: { id: sessionId } })
  }

  const handleArchive = async (courseId: string) => {
    setActionLoading(true)
    try {
      await apiFetch(`/api/courses/${courseId}/archive`, { method: 'POST' })
      if (selected?.course_id === courseId) {
        selectSession(null)
        stopPolling()
      }
      showSuccess('Course diarsipkan')
      await Promise.all([loadSessions(), loadCourses()])
    } catch (e) {
      showError('Course belum diarsipkan', e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setActionLoading(false)
    }
  }

  const handleDelete = async (courseId: string) => {
    setActionLoading(true)
    try {
      await apiFetch(`/api/courses/${courseId}`, { method: 'DELETE' })
      setCourses((current) => current.filter((course) => course.id !== courseId))
      setSessions((current) => current.filter((session) => session.course_id !== courseId))
      if (selected?.course_id === courseId) {
        selectSession(null)
        stopPolling()
      }
      showSuccess('Course dihapus')
      await Promise.all([loadSessions(), loadCourses()])
    } catch (e) {
      showError('Course belum dihapus', e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setActionLoading(false)
    }
  }

  const handleArchiveSession = async (courseId: string, sessionId: string) => {
    setActionLoading(true)
    try {
      await apiFetch(`/api/courses/${courseId}/sessions/${sessionId}/archive`, { method: 'POST' })
      setSessions((current) => current.filter((session) => session.session_id !== sessionId))
      if (selectedSessionId === sessionId) {
        selectSession(null)
        stopPolling()
      }
      showSuccess('Session diarsipkan')
      await loadSessions()
    } catch (e) {
      showError('Session belum diarsipkan', e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setActionLoading(false)
    }
  }

  const handleDeleteSession = async (courseId: string, sessionId: string) => {
    setActionLoading(true)
    try {
      await apiFetch(`/api/courses/${courseId}/sessions/${sessionId}`, { method: 'DELETE' })
      setSessions((current) => current.filter((session) => session.session_id !== sessionId))
      if (selectedSessionId === sessionId) {
        selectSession(null)
        stopPolling()
      }
      showSuccess('Session dihapus')
      await loadSessions()
    } catch (e) {
      showError('Session belum dihapus', e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setActionLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b border-line bg-paper">
        <div className="flex h-14 w-full items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold text-ink">Signal-Learn</span>
            <Badge>Guru</Badge>
          </div>
          <div className="flex items-center gap-3">
            {user?.name && <span className="text-sm text-body">{user.name}</span>}
            <Button variant="ghost" size="sm" onClick={() => logout()}>
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex items-center justify-end gap-2 text-sm text-body">
            {selected?.is_active && isPolling && <Badge variant="success"><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-green" />Monitoring live</Badge>}
            {selected?.is_active && !isPolling && <Badge variant="neutral">Monitoring dijeda</Badge>}
            {hasWorkspaceData && <Button size="sm" onClick={() => setCreateCourseOpen(true)}>+ Course baru</Button>}
        </div>

        {pollingError && (
          <div className="rounded-lg bg-red-soft px-4 py-3 text-sm text-red">{pollingError}</div>
        )}

        {selected ? (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(320px,0.42fr)_minmax(0,0.58fr)]">
            <SessionList courses={courses} sessions={sessions} selectedSessionId={selectedSessionId} loading={sessionsLoading} starting={starting} actionLoading={actionLoading} onSelect={handleSelect} onStart={startCourse} onReview={handleReview} onArchiveCourse={handleArchive} onDeleteCourse={handleDelete} onArchiveSession={handleArchiveSession} onDeleteSession={handleDeleteSession} />
            <section className="min-w-0">
              <div className="space-y-4">
                <div className="flex flex-col gap-3 rounded-2xl border border-line bg-paper p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-clay">Ruang kerja aktif</p>
                    <h1 className="mt-1 text-xl font-bold text-ink">{selected.course_title}</h1>
                    <p className="mt-1 text-sm text-body">{selected.is_active ? 'Session sedang berlangsung' : 'Session telah selesai'} · {selected.session_code}</p>
                  </div>
                  {selected.is_active ? <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
                    <Button
                      size="sm"
                      variant={isPolling ? 'outline' : 'default'}
                      className="whitespace-nowrap"
                      onClick={handleToggleMonitoring}
                      title={isPolling ? 'Jeda pembaruan status' : 'Lanjutkan pembaruan status'}
                    >
                      {isPolling ? (
                        <>
                          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><rect x="4" y="3" width="3" height="10" rx="1" /><rect x="9" y="3" width="3" height="10" rx="1" /></svg>
                          Jeda monitoring
                        </>
                      ) : (
                        <>
                          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M5 3.5v9l7-4.5z" /></svg>
                          Lanjutkan monitoring
                        </>
                      )}
                    </Button>
                    <Button size="sm" variant="ghost" className="whitespace-nowrap" onClick={refresh}>Segarkan</Button>
                  </div> : <Button size="sm" onClick={() => handleReview(selected.session_id)}>Lihat review</Button>}
                </div>

                  {selected.is_active ? <>
                  <div className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-paper p-1 shadow-sm">
                    {([['overview', 'Ikhtisar'], ['access', 'Bagikan & akses']] as const).map(([tab, label]) => <button key={tab} type="button" onClick={() => setWorkspaceTab(tab)} className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${workspaceTab === tab ? 'bg-ink text-white' : 'text-muted hover:bg-cream hover:text-ink'}`}>{label}</button>)}
                  </div>
                  {workspaceTab === 'overview' && <div className="space-y-4">
                    {status && status.red_count >= 5 && (
                      <div className="flex items-center gap-3 rounded-xl border border-red bg-red-soft px-4 py-3 text-sm text-red" role="alert">
                        <span aria-hidden="true" className="text-lg">⚠️</span>
                        <span><strong>{status.red_count} siswa</strong> butuh bantuan sekarang. Pertimbangkan untuk meninjau kelas.</span>
                      </div>
                    )}
                    <StatusSummary redCount={status?.red_count ?? 0} yellowCount={status?.yellow_count ?? 0} greenCount={status?.green_count ?? 0} totalParticipants={status?.total_participants ?? 0} elapsedSeconds={status?.elapsed_seconds ?? 0} lastUpdated={status?.last_updated} /><SessionTimer sessionStartTime={selected.session_start_time} isActive={selected.is_active} onStart={handleStart} onEnd={handleEnd} starting={starting} ending={ending} /></div>}
                  {workspaceTab === 'access' && <div className="grid gap-4 xl:grid-cols-2"><ShareSessionPanel sessionCode={selected.session_code} isActive={selected.is_active} /><CodeManagement courseId={selected.course_id} sessionId={selected.session_id} /></div>}
                </> : <div className="rounded-2xl border border-line bg-paper p-8 text-center shadow-sm"><p className="text-sm text-body">Session ini sudah selesai. Buka review untuk melihat ringkasan hasil kelas.</p></div>}
              </div>
            </section>
          </div>
        ) : sessions.length === 0 && courses.length === 0 && !coursesLoading ? (
          <div className="flex min-h-[560px] items-center justify-center rounded-2xl border border-line bg-paper p-6 shadow-sm sm:p-10">
            <div className="mx-auto max-w-md text-center"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sage-soft text-2xl text-sage">✦</div><p className="mt-5 text-xs font-bold uppercase tracking-widest text-clay">Langkah pertama</p><h2 className="mt-2 text-2xl font-bold tracking-tight text-ink">Buat course pertama Anda</h2><p className="mt-3 text-sm leading-6 text-body">Buat course terjadwal, lalu mulai session ketika kelas siap dimulai.</p><Button className="mt-6" size="lg" onClick={() => setCreateCourseOpen(true)}>Buat course <span aria-hidden="true">↗</span></Button></div>
          </div>
        ) : (
          <SessionList courses={courses} sessions={sessions} selectedSessionId={selectedSessionId} loading={sessionsLoading} starting={starting} actionLoading={actionLoading} onSelect={handleSelect} onStart={startCourse} onReview={handleReview} onArchiveCourse={handleArchive} onDeleteCourse={handleDelete} onArchiveSession={handleArchiveSession} onDeleteSession={handleDeleteSession} />
        )}
      </main>
      <CreateCourseModal open={createCourseOpen} onOpenChange={setCreateCourseOpen} onCreated={createCourseAndStart} />
    </div>
  )
}
