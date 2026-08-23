import { and, count, countDistinct, eq, isNull } from 'drizzle-orm'
import { v4 as uuidv4 } from 'uuid'
import { db } from '../db'
import {
  courseSessions,
  joinCodes,
  participants,
  sessionDashboard,
  sessionSummaries,
  statusEvents,
} from '../db/schema'
import { APIError } from '../utils/errors'
import { getCourseForUpdate } from './course.service'

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export interface SessionSummaryData {
  total_participants: number
  participants_via_link: number
  participants_via_code: number
  codes_generated_count: number
  codes_revoked_count: number
  final_red_count: number
  final_yellow_count: number
  final_green_count: number
  duration_seconds: number
}

export async function getCourseSession(courseId: string, sessionId: string) {
  const [session] = await db
    .select()
    .from(courseSessions)
    .where(and(eq(courseSessions.id, sessionId), eq(courseSessions.course_id, courseId), isNull(courseSessions.deleted_at)))
    .limit(1)
  if (!session) {
    throw new APIError(404, 'SESSION_NOT_FOUND', 'Session not found')
  }
  return session
}

export async function getSessionForTeacher(courseId: string, sessionId: string, userId: string) {
  await getCourseForUpdate(courseId, userId)
  return getCourseSession(courseId, sessionId)
}

export async function archiveSession(courseId: string, sessionId: string, userId: string): Promise<void> {
  await getCourseForUpdate(courseId, userId)
  const session = await getCourseSession(courseId, sessionId)
  if (session.is_active) {
    throw new APIError(400, 'SESSION_ACTIVE', 'Akhiri session sebelum mengarsipkan')
  }

  await db.update(courseSessions).set({ deleted_at: new Date() }).where(eq(courseSessions.id, sessionId))
}

export async function deleteSession(courseId: string, sessionId: string, userId: string): Promise<void> {
  await getCourseForUpdate(courseId, userId)
  const session = await getCourseSession(courseId, sessionId)
  if (session.is_active) {
    throw new APIError(400, 'SESSION_ACTIVE', 'Akhiri session sebelum menghapus')
  }

  await db.delete(courseSessions).where(eq(courseSessions.id, sessionId))
}

export async function startSession(courseId: string, sessionId: string, userId: string) {
  const course = await getCourseForUpdate(courseId, userId)

  const [existing] = await db
    .select({ id: courseSessions.id })
    .from(courseSessions)
    .where(eq(courseSessions.id, sessionId))
    .limit(1)
  if (existing) {
    throw new APIError(400, 'SESSION_ALREADY_ACTIVE', 'A session with this ID already exists')
  }

  const [active] = await db
    .select({ id: courseSessions.id })
    .from(courseSessions)
    .where(and(eq(courseSessions.course_id, courseId), eq(courseSessions.is_active, true), isNull(courseSessions.deleted_at)))
    .limit(1)
  if (active) {
    throw new APIError(400, 'SESSION_ALREADY_ACTIVE', 'A session is already active for this course')
  }

  const now = new Date()

  await db.transaction(async (tx) => {
    await tx.insert(courseSessions).values({
      id: sessionId,
      course_id: courseId,
      session_start_time: now,
      is_active: true,
    })
    await tx.insert(sessionDashboard).values({
      id: uuidv4(),
      session_id: sessionId,
      red_count: 0,
      yellow_count: 0,
      green_count: 0,
      total_participants: 0,
      active_participants: 0,
      elapsed_seconds: 0,
    })
  })

  return {
    session_id: sessionId,
    is_active: true,
    session_start_time: now,
    shareable_link: `https://signal-learn.web.id/session/${course.session_code}`,
  }
}

async function computeSessionSummary(tx: Tx, sessionId: string, durationSeconds: number): Promise<SessionSummaryData> {
  const [totalRow] = await tx
    .select({ value: countDistinct(participants.id) })
    .from(participants)
    .where(eq(participants.session_id, sessionId))
  const [linkRow] = await tx
    .select({ value: countDistinct(participants.id) })
    .from(participants)
    .where(and(eq(participants.session_id, sessionId), eq(participants.join_method, 'link')))
  const [codeRow] = await tx
    .select({ value: countDistinct(participants.id) })
    .from(participants)
    .where(and(eq(participants.session_id, sessionId), eq(participants.join_method, 'code')))
  const [codesGenRow] = await tx
    .select({ value: count() })
    .from(joinCodes)
    .where(eq(joinCodes.session_id, sessionId))
  const [codesRevRow] = await tx
    .select({ value: count() })
    .from(joinCodes)
    .where(and(eq(joinCodes.session_id, sessionId), eq(joinCodes.status, 'revoked')))

  const statusCounts = { red: 0, yellow: 0, green: 0 }
  for (const status of ['red', 'yellow', 'green'] as const) {
    const [row] = await tx
      .select({ value: countDistinct(statusEvents.id) })
      .from(statusEvents)
      .innerJoin(participants, eq(statusEvents.participant_id, participants.id))
      .where(and(eq(participants.session_id, sessionId), eq(statusEvents.status, status), eq(statusEvents.is_reset, false)))
    statusCounts[status] = row?.value ?? 0
  }

  return {
    total_participants: totalRow?.value ?? 0,
    participants_via_link: linkRow?.value ?? 0,
    participants_via_code: codeRow?.value ?? 0,
    codes_generated_count: codesGenRow?.value ?? 0,
    codes_revoked_count: codesRevRow?.value ?? 0,
    final_red_count: statusCounts.red,
    final_yellow_count: statusCounts.yellow,
    final_green_count: statusCounts.green,
    duration_seconds: durationSeconds,
  }
}

export async function endSession(sessionId: string, userId: string) {
  const [session] = await db
    .select()
    .from(courseSessions)
    .where(and(eq(courseSessions.id, sessionId), isNull(courseSessions.deleted_at)))
    .limit(1)
  if (!session) {
    throw new APIError(404, 'SESSION_NOT_FOUND', 'Session not found')
  }
  await getCourseForUpdate(session.course_id, userId)

  if (!session.is_active) {
    throw new APIError(400, 'SESSION_NOT_ACTIVE', 'Session is not active')
  }

  const endTime = new Date()
  const startTime = new Date(session.session_start_time)
  const durationSeconds = Math.max(0, Math.floor((endTime.getTime() - startTime.getTime()) / 1000))

  let summary: SessionSummaryData

  await db.transaction(async (tx) => {
    summary = await computeSessionSummary(tx, sessionId, durationSeconds)
    await tx
      .update(courseSessions)
      .set({ session_end_time: endTime, is_active: false })
      .where(eq(courseSessions.id, sessionId))
    await tx.insert(sessionSummaries).values({
      id: uuidv4(),
      session_id: sessionId,
      total_participants: summary.total_participants,
      participants_via_link: summary.participants_via_link,
      participants_via_code: summary.participants_via_code,
      codes_generated_count: summary.codes_generated_count,
      codes_revoked_count: summary.codes_revoked_count,
      final_red_count: summary.final_red_count,
      final_yellow_count: summary.final_yellow_count,
      final_green_count: summary.final_green_count,
      duration_seconds: summary.duration_seconds,
    })
  })

  return {
    session_id: sessionId,
    is_active: false,
    session_end_time: endTime,
    summary: summary!,
  }
}

export interface SessionSummaryWithBreakdown {
  session_id: string
  total_participants: number
  participants_via_link: number
  participants_via_code: number
  codes_generated_count: number
  codes_revoked_count: number
  final_red_count: number
  final_yellow_count: number
  final_green_count: number
  duration_seconds: number
  created_at: Date
  breakdown: {
    red_pct: number
    yellow_pct: number
    green_pct: number
  }
}

export async function getSessionSummary(sessionId: string, userId: string): Promise<SessionSummaryWithBreakdown> {
  const [session] = await db
    .select()
    .from(courseSessions)
    .where(and(eq(courseSessions.id, sessionId), isNull(courseSessions.deleted_at)))
    .limit(1)
  if (!session) {
    throw new APIError(404, 'SESSION_NOT_FOUND', 'Session not found')
  }
  await getCourseForUpdate(session.course_id, userId)

  const [summary] = await db
    .select()
    .from(sessionSummaries)
    .where(eq(sessionSummaries.session_id, sessionId))
    .limit(1)
  if (!summary) {
    throw new APIError(404, 'SUMMARY_NOT_FOUND', 'Session summary not found')
  }

  const statusTotal = summary.final_red_count + summary.final_yellow_count + summary.final_green_count
  const pct = (n: number) => (statusTotal > 0 ? Math.round((n / statusTotal) * 100) : 0)

  return {
    session_id: sessionId,
    total_participants: summary.total_participants,
    participants_via_link: summary.participants_via_link,
    participants_via_code: summary.participants_via_code,
    codes_generated_count: summary.codes_generated_count,
    codes_revoked_count: summary.codes_revoked_count,
    final_red_count: summary.final_red_count,
    final_yellow_count: summary.final_yellow_count,
    final_green_count: summary.final_green_count,
    duration_seconds: summary.duration_seconds,
    created_at: summary.created_at,
    breakdown: {
      red_pct: pct(summary.final_red_count),
      yellow_pct: pct(summary.final_yellow_count),
      green_pct: pct(summary.final_green_count),
    },
  }
}
