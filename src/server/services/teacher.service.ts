import { and, desc, eq, isNull } from 'drizzle-orm'
import { db } from '../db'
import { courseSessions, courses } from '../db/schema'

export interface TeacherSessionRow {
  session_id: string
  course_id: string
  course_title: string
  session_code: string
  is_active: boolean
  session_start_time: Date | null
  session_end_time: Date | null
}

export async function listTeacherSessions(instructorId: string): Promise<TeacherSessionRow[]> {
  const rows = await db
    .select({
      session_id: courseSessions.id,
      course_id: courses.id,
      course_title: courses.title,
      session_code: courses.session_code,
      is_active: courseSessions.is_active,
      session_start_time: courseSessions.session_start_time,
      session_end_time: courseSessions.session_end_time,
    })
    .from(courseSessions)
    .innerJoin(courses, eq(courseSessions.course_id, courses.id))
    .where(and(eq(courses.instructor_id, instructorId), isNull(courses.deleted_at), isNull(courseSessions.deleted_at)))
    .orderBy(desc(courseSessions.session_start_time))

  return rows
}