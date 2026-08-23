import { and, eq, isNull, sql } from 'drizzle-orm'
import { v4 as uuidv4 } from 'uuid'
import { db } from '../db'
import { courseSessions, courses, joinCodes, participants, users } from '../db/schema'
import { APIError } from '../utils/errors'

export interface SessionInfo {
  course_title: string
  instructor_name: string | null
  duration_minutes: number
  allow_anonymous: boolean
}

function validateName(name: unknown): string | null {
  if (name === undefined || name === null) return null
  if (typeof name !== 'string') {
    throw new APIError(400, 'VALIDATION_ERROR', 'name must be a string')
  }
  const trimmed = name.trim()
  if (trimmed.length > 255) {
    throw new APIError(400, 'VALIDATION_ERROR', 'name must be at most 255 characters')
  }
  return trimmed || null
}

export async function getSessionInfo(sessionId: string): Promise<SessionInfo> {
  const [row] = await db
    .select({
      course_title: courses.title,
      instructor_name: users.name,
      duration_minutes: courses.duration_minutes,
      allow_anonymous: courses.allow_anonymous,
    })
    .from(courseSessions)
    .innerJoin(courses, eq(courseSessions.course_id, courses.id))
    .innerJoin(users, eq(courses.instructor_id, users.id))
    .where(eq(courseSessions.id, sessionId))
    .limit(1)

  if (!row) {
    throw new APIError(400, 'SESSION_NOT_ACTIVE', 'Session not found or not active')
  }
  return row
}

interface JoinResult {
  participant_id: string
  session_info: SessionInfo
}

async function createParticipant(opts: {
  sessionId: string
  joinCodeId: string | null
  joinMethod: 'code' | 'link'
  name: string | null
  course: { allow_anonymous: boolean }
}): Promise<JoinResult> {
  const { sessionId, joinCodeId, joinMethod, name, course } = opts

  if (!course.allow_anonymous && !name) {
    throw new APIError(400, 'NAME_REQUIRED', 'Name is required for this session')
  }

  const participantId = uuidv4()
  const now = new Date()

  await db.transaction(async (tx) => {
    await tx.insert(participants).values({
      id: participantId,
      session_id: sessionId,
      join_code_id: joinCodeId,
      join_method: joinMethod,
      name,
      join_timestamp: now,
      is_active: true,
    })
    if (joinCodeId) {
      await tx.update(joinCodes).set({ usage_count: sql`${joinCodes.usage_count} + 1` }).where(eq(joinCodes.id, joinCodeId))
    }
  })

  return {
    participant_id: participantId,
    session_info: await getSessionInfo(sessionId),
  }
}

export async function joinByCode(code: string, name?: unknown): Promise<JoinResult> {
  const normalized = code.trim().toUpperCase()
  if (normalized.length < 3 || normalized.length > 50 || !/^[A-Z0-9]+(-[A-Z0-9]+)*$/.test(normalized)) {
    throw new APIError(400, 'VALIDATION_ERROR', 'code must be 3-50 characters, alphanumeric with hyphens')
  }
  const cleanName = validateName(name)

  const [joinCode] = await db
    .select()
    .from(joinCodes)
    .where(and(sql`lower(${joinCodes.code}) = ${normalized.toLowerCase()}`, eq(joinCodes.status, 'active')))
    .limit(1)
  if (!joinCode) {
    throw new APIError(400, 'CODE_NOT_FOUND', 'Code not found or revoked')
  }

  const [session] = await db
    .select()
    .from(courseSessions)
    .where(and(eq(courseSessions.id, joinCode.session_id), eq(courseSessions.is_active, true), isNull(courseSessions.deleted_at)))
    .limit(1)
  if (!session) {
    throw new APIError(400, 'SESSION_NOT_ACTIVE', 'Session not active')
  }

  const [course] = await db
    .select()
    .from(courses)
    .where(and(eq(courses.id, session.course_id), isNull(courses.deleted_at)))
    .limit(1)
  if (!course) {
    throw new APIError(400, 'SESSION_NOT_ACTIVE', 'Session not active')
  }

  return createParticipant({
    sessionId: session.id,
    joinCodeId: joinCode.id,
    joinMethod: 'code',
    name: cleanName,
    course,
  })
}

export async function joinByLink(sessionCode: string, name?: unknown): Promise<JoinResult> {
  const normalized = sessionCode.trim().toUpperCase()
  const cleanName = validateName(name)

  const [course] = await db
    .select()
    .from(courses)
    .where(and(sql`lower(${courses.session_code}) = ${normalized.toLowerCase()}`, isNull(courses.deleted_at)))
    .limit(1)
  if (!course) {
    throw new APIError(400, 'SESSION_CODE_NOT_FOUND', 'Session code not found')
  }

  const [session] = await db
    .select()
    .from(courseSessions)
    .where(and(eq(courseSessions.course_id, course.id), eq(courseSessions.is_active, true), isNull(courseSessions.deleted_at)))
    .limit(1)
  if (!session) {
    throw new APIError(400, 'SESSION_NOT_ACTIVE', 'Session not active')
  }

  return createParticipant({
    sessionId: session.id,
    joinCodeId: null,
    joinMethod: 'link',
    name: cleanName,
    course,
  })
}