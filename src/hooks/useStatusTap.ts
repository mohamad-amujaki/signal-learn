import { useCallback, useRef, useState } from 'react'
import { apiFetch, ApiError } from '../lib/auth'

export type StatusColor = 'red' | 'yellow' | 'green'

interface UseStatusTapOptions {
  participantId: string
  onStatusChange?: (color: StatusColor | null) => void
}

export function useStatusTap({ participantId, onStatusChange }: UseStatusTapOptions) {
  const [lastStatus, setLastStatus] = useState<StatusColor | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lastTapRef = useRef<StatusColor | null>(null)

  const submit = useCallback(
    async (color: StatusColor) => {
      setError(null)
      setSending(true)
      try {
        const data = await apiFetch<{ status: StatusColor; auto_reset_at: string }>('/api/status-events', {
          method: 'POST',
          body: JSON.stringify({ participant_id: participantId, status: color }),
        })
        lastTapRef.current = data.status
        setLastStatus(data.status)
        onStatusChange?.(data.status)
      } catch (e) {
        if (e instanceof ApiError && e.status === 429) {
          setError('Terlalu cepat. Tunggu sebentar sebelum memilih status lagi.')
        } else {
          setError(e instanceof Error ? e.message : 'Status gagal dikirim.')
        }
      } finally {
        setSending(false)
      }
    },
    [participantId, onStatusChange],
  )

  return { lastStatus, sending, error, submit }
}
