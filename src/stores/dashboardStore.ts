import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'

export interface SessionStatus {
  session_id: string
  red_count: number
  yellow_count: number
  green_count: number
  total_participants: number
  active_participants: number
  elapsed_seconds: number
  last_updated: string
}

interface DashboardState {
  activeSessions: Map<string, SessionStatus>
  selectedSessionId: string | null
  isPolling: boolean
  pollingError: string | null
  updateSessionStatus: (sessionId: string, status: SessionStatus) => void
  selectSession: (sessionId: string | null) => void
  startPolling: () => void
  stopPolling: () => void
  setPollingError: (error: string | null) => void
  clearSessions: () => void
}

export const useDashboardStore = create<DashboardState>()(
  subscribeWithSelector((set) => ({
    activeSessions: new Map<string, SessionStatus>(),
    selectedSessionId: null,
    isPolling: false,
    pollingError: null,

    updateSessionStatus: (sessionId, status) =>
      set((state) => {
        const next = new Map(state.activeSessions)
        next.set(sessionId, status)
        return { activeSessions: next }
      }),

    selectSession: (sessionId) => set({ selectedSessionId: sessionId }),

    startPolling: () => set({ isPolling: true, pollingError: null }),

    stopPolling: () => set({ isPolling: false }),

    setPollingError: (error) => set({ pollingError: error }),

    clearSessions: () => set({ activeSessions: new Map(), selectedSessionId: null }),
  })),
)