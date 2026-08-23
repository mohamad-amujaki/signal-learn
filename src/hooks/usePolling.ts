import { useEffect, useRef } from 'react'
import { apiFetch, ApiError } from '../lib/auth'
import { useDashboardStore } from '../stores/dashboardStore'

export function usePolling(sessionId: string | null, courseId: string | null, interval = 3000) {
  const isPolling = useDashboardStore((s) => s.isPolling)
  const startPolling = useDashboardStore((s) => s.startPolling)
  const stopPolling = useDashboardStore((s) => s.stopPolling)
  const updateSessionStatus = useDashboardStore((s) => s.updateSessionStatus)
  const setPollingError = useDashboardStore((s) => s.setPollingError)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const refreshRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (!sessionId || !courseId || !isPolling) return

    let cancelled = false

    const tick = async () => {
      try {
        const data = await apiFetch<{
          session_id: string
          red_count: number
          yellow_count: number
          green_count: number
          total_participants: number
          active_participants: number
          elapsed_seconds: number
          last_updated: string
        }>(`/api/courses/${courseId}/sessions/${sessionId}/status-summary`)

        if (cancelled) return
        updateSessionStatus(sessionId, {
          session_id: data.session_id,
          red_count: data.red_count,
          yellow_count: data.yellow_count,
          green_count: data.green_count,
          total_participants: data.total_participants,
          active_participants: data.active_participants,
          elapsed_seconds: data.elapsed_seconds,
          last_updated: data.last_updated,
        })
        setPollingError(null)
      } catch (error) {
        if (cancelled) return
        if (error instanceof ApiError && error.status === 404) {
          stopPolling()
          return
        }
        setPollingError(error instanceof Error ? error.message : 'Polling failed')
      }
    }

    refreshRef.current = () => { void tick() }

    tick()
    intervalRef.current = setInterval(tick, interval)

    return () => {
      cancelled = true
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
      refreshRef.current = null
    }
  }, [sessionId, courseId, isPolling, interval, startPolling, stopPolling, updateSessionStatus, setPollingError])

  return { isPolling, startPolling, stopPolling, refresh: () => refreshRef.current?.() }
}
