import { and, desc, eq, gt, isNull } from 'drizzle-orm'
import { db } from '../db'
import { courseSessions, courses, participants, statusEvents, users } from '../db/schema'
import { APIError } from '../utils/errors'

export async function getParticipantSessionInfo(participantId: string) {
  const [row] = await db
    .select({
      participant_id: participants.id,
      is_active: participants.is_active,
      course_title: courses.title,
      instructor_name: users.name,
      duration_minutes: courses.duration_minutes,
      allow_anonymous: courses.allow_anonymous,
    })
    .from(participants)
    .innerJoin(courseSessions, eq(participants.session_id, courseSessions.id))
    .innerJoin(courses, eq(courseSessions.course_id, courses.id))
    .innerJoin(users, eq(courses.instructor_id, users.id))
    .where(and(eq(participants.id, participantId), isNull(courses.deleted_at)))
    .limit(1)

  if (!row) {
    throw new APIError(400, 'PARTICIPANT_NOT_FOUND', 'Participant not found')
  }

  const [event] = await db
    .select({ status: statusEvents.status })
    .from(statusEvents)
    .where(and(
      eq(statusEvents.participant_id, participantId),
      eq(statusEvents.is_reset, false),
      gt(statusEvents.auto_reset_at, new Date()),
    ))
    .orderBy(desc(statusEvents.triggered_at))
    .limit(1)

  return {
    participant_id: row.participant_id,
    session_info: {
      course_title: row.course_title,
      instructor_name: row.instructor_name,
      duration_minutes: row.duration_minutes,
      allow_anonymous: row.allow_anonymous,
    },
    current_status: event?.status ?? null,
  }
}
