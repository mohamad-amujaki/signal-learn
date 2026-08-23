import { and, count, eq, gt, isNull } from 'drizzle-orm'
import { v4 as uuidv4 } from 'uuid'
import { db } from '../db'
import { courseSessions, participants, sessionDashboard, statusEvents } from '../db/schema'
import { APIError } from '../utils/errors'

const AUTO_RESET_MS = 5 * 60 * 1000
const WINDOW_MS = 60 * 1000
const MAX_PER_MINUTE = 60
const MAX_PER_SECOND = 1
const DASHBOARD_RETRY_ATTEMPTS = 5

type Status = 'red' | 'yellow' | 'green'
const STATUSES: Status[] = ['red', 'yellow', 'green']

interface RateLimitBucket {
  timestamps: number[]
}

const rateLimitStore = new Map<string, RateLimitBucket>()

export function checkRateLimit(participantId: string): number {
  const now = Date.now()
  let bucket = rateLimitStore.get(participantId)
  if (!bucket) {
    bucket = { timestamps: [] }
    rateLimitStore.set(participantId, bucket)
  }

  const windowStart = now - WINDOW_MS
  const recent = bucket.timestamps.filter((t) => t > windowStart)
  bucket.timestamps = recent

  const withinLastSecond = recent.filter((t) => t > now - 1000)
  if (withinLastSecond.length >= MAX_PER_SECOND) {
    return 1
  }
  if (recent.length >= MAX_PER_MINUTE) {
    const oldest = recent[0]
    return Math.ceil((oldest + WINDOW_MS - now) / 1000)
  }

  bucket.timestamps.push(now)
  return 0
}

export interface StatusEventResult {
  event_id: string
  participant_id: string
  status: Status
  triggered_at: Date
  auto_reset_at: Date
}

export async function createStatusEvent(participantId: string, statusRaw: string): Promise<StatusEventResult> {
  if (!STATUSES.includes(statusRaw as Status)) {
    throw new APIError(400, 'VALIDATION_ERROR', "status must be 'red', 'yellow', or 'green'")
  }
  const status = statusRaw as Status

  const retryAfter = checkRateLimit(participantId)
  if (retryAfter > 0) {
    throw new APIError(429, 'RATE_LIMITED', 'Too many requests')
  }

  const [participant] = await db
    .select()
    .from(participants)
    .where(and(eq(participants.id, participantId), eq(participants.is_active, true)))
    .limit(1)
  if (!participant) {
    throw new APIError(404, 'PARTICIPANT_NOT_FOUND', 'Participant not found')
  }

  const [session] = await db
    .select()
    .from(courseSessions)
    .where(and(eq(courseSessions.id, participant.session_id), eq(courseSessions.is_active, true), isNull(courseSessions.deleted_at)))
    .limit(1)
  if (!session) {
    throw new APIError(400, 'SESSION_NOT_ACTIVE', 'Session is not active')
  }

  const now = new Date()
  const autoResetAt = new Date(now.getTime() + AUTO_RESET_MS)
  const eventId = uuidv4()

  await db.transaction(async (tx) => {
    await tx.insert(statusEvents).values({
      id: eventId,
      participant_id: participantId,
      status,
      triggered_at: now,
      auto_reset_at: autoResetAt,
      is_reset: false,
    })
  })

  await updateDashboard(session.id)

  return {
    event_id: eventId,
    participant_id: participantId,
    status,
    triggered_at: now,
    auto_reset_at: autoResetAt,
  }
}

interface DashboardCounts {
  red_count: number
  yellow_count: number
  green_count: number
  total_participants: number
  active_participants: number
  elapsed_seconds: number
}

async function computeDashboardCounts(sessionId: string, sessionStart: Date): Promise<DashboardCounts> {
  const cutoff = new Date(Date.now() - AUTO_RESET_MS)

  const statusRows = await db
    .select({ status: statusEvents.status, value: count() })
    .from(statusEvents)
    .innerJoin(participants, eq(statusEvents.participant_id, participants.id))
    .where(
      and(
        eq(participants.session_id, sessionId),
        eq(statusEvents.is_reset, false),
        gt(statusEvents.triggered_at, cutoff),
      ),
    )
    .groupBy(statusEvents.status)

  const counts: DashboardCounts = {
    red_count: 0,
    yellow_count: 0,
    green_count: 0,
    total_participants: 0,
    active_participants: 0,
    elapsed_seconds: Math.max(0, Math.floor((Date.now() - sessionStart.getTime()) / 1000)),
  }

  for (const row of statusRows) {
    if (row.status === 'red') counts.red_count = row.value
    if (row.status === 'yellow') counts.yellow_count = row.value
    if (row.status === 'green') counts.green_count = row.value
  }

  const participantRows = await db
    .select({ is_active: participants.is_active, value: count() })
    .from(participants)
    .where(eq(participants.session_id, sessionId))
    .groupBy(participants.is_active)

  for (const row of participantRows) {
    if (row.is_active) counts.active_participants = row.value
    counts.total_participants += row.value
  }

  return counts
}

export async function updateDashboard(sessionId: string): Promise<void> {
  const [session] = await db
    .select()
    .from(courseSessions)
    .where(eq(courseSessions.id, sessionId))
    .limit(1)
  if (!session) {
    throw new APIError(404, 'SESSION_NOT_FOUND', 'Session not found')
  }

  for (let attempt = 0; attempt < DASHBOARD_RETRY_ATTEMPTS; attempt++) {
    const [dashboard] = await db
      .select()
      .from(sessionDashboard)
      .where(eq(sessionDashboard.session_id, sessionId))
      .limit(1)
    if (!dashboard) {
      throw new APIError(404, 'DASHBOARD_NOT_FOUND', 'Dashboard not found')
    }

    const counts = await computeDashboardCounts(sessionId, session.session_start_time)

    const result = await db
      .update(sessionDashboard)
      .set({
        red_count: counts.red_count,
        yellow_count: counts.yellow_count,
        green_count: counts.green_count,
        total_participants: counts.total_participants,
        active_participants: counts.active_participants,
        elapsed_seconds: counts.elapsed_seconds,
        last_updated: new Date(),
        version: dashboard.version + 1,
      })
      .where(and(eq(sessionDashboard.id, dashboard.id), eq(sessionDashboard.version, dashboard.version)))

    if (result[0].affectedRows > 0) return
  }

  throw new APIError(409, 'DASHBOARD_CONFLICT', 'Dashboard update conflicted, please retry')
}

export async function getDashboardSummary(sessionId: string) {
  const [dashboard] = await db
    .select()
    .from(sessionDashboard)
    .where(eq(sessionDashboard.session_id, sessionId))
    .limit(1)
  if (!dashboard) {
    throw new APIError(404, 'DASHBOARD_NOT_FOUND', 'Dashboard not found')
  }
  return dashboard
}