import { and, count, eq, gte, sql } from 'drizzle-orm'
import { db } from '../db'
import { courseSessions, courses, participants, sessionSummaries, users } from '../db/schema'

function periodStart(period: 'day' | 'week' | 'month'): Date {
  const now = new Date()
  if (period === 'day') {
    now.setHours(0, 0, 0, 0)
  } else if (period === 'week') {
    now.setHours(0, 0, 0, 0)
    const day = (now.getDay() + 6) % 7
    now.setDate(now.getDate() - day)
  } else {
    now.setDate(1)
    now.setHours(0, 0, 0, 0)
  }
  return now
}

export interface AdminStats {
  total_teachers: number
  total_sessions: number
  total_participants: number
  avg_per_session: number
  status_distribution: { red: number; yellow: number; green: number }
}

export async function getAdminStats(period: 'day' | 'week' | 'month' = 'day'): Promise<AdminStats> {
  const start = periodStart(period)

  const teachersRows = await db
    .select({ value: count() })
    .from(users)
    .where(eq(users.role, 'teacher'))

  const sessionsRows = await db
    .select({ value: count() })
    .from(courseSessions)
    .where(gte(courseSessions.created_at, start))

  const participantsRows = await db
    .select({ value: count() })
    .from(participants)
    .where(gte(participants.created_at, start))

  const distribution = await db
    .select({
      red: sql<number>`COALESCE(SUM(${sessionSummaries.final_red_count}), 0)`,
      yellow: sql<number>`COALESCE(SUM(${sessionSummaries.final_yellow_count}), 0)`,
      green: sql<number>`COALESCE(SUM(${sessionSummaries.final_green_count}), 0)`,
    })
    .from(sessionSummaries)
    .where(gte(sessionSummaries.created_at, start))

  const red = Number(distribution[0]?.red ?? 0)
  const yellow = Number(distribution[0]?.yellow ?? 0)
  const green = Number(distribution[0]?.green ?? 0)
  const distTotal = red + yellow + green

  const pct = (n: number) => (distTotal > 0 ? Math.round((n / distTotal) * 100) : 0)

  const totalSessions = sessionsRows[0]?.value ?? 0
  const totalParticipants = participantsRows[0]?.value ?? 0

  return {
    total_teachers: teachersRows[0]?.value ?? 0,
    total_sessions: totalSessions,
    total_participants: totalParticipants,
    avg_per_session: totalSessions > 0 ? Math.round((totalParticipants / totalSessions) * 100) / 100 : 0,
    status_distribution: { red: pct(red), yellow: pct(yellow), green: pct(green) },
  }
}

export interface CourseStats {
  session_count: number
  avg_participants: number
}

export async function getCourseStats(courseId: string): Promise<CourseStats> {
  const rows = await db
    .select({
      session_count: count(courseSessions.id),
      avg_participants: sql<number>`COALESCE(AVG(${sessionSummaries.total_participants}), 0)`,
    })
    .from(courseSessions)
    .leftJoin(sessionSummaries, eq(sessionSummaries.session_id, courseSessions.id))
    .where(eq(courseSessions.course_id, courseId))

  const row = rows[0]
  return {
    session_count: Number(row?.session_count ?? 0),
    avg_participants: Math.round(Number(row?.avg_participants ?? 0) * 100) / 100,
  }
}

export interface AdminCourseRow {
  id: string
  title: string
  status: string
  instructor_email: string | null
  created_at: Date
  session_count: number
  avg_participants: number
}

export interface AdminCourseList {
  data: AdminCourseRow[]
  total: number
  limit: number
  offset: number
}

export async function listAdminCourses(params: {
  instructor_id?: string
  status?: string
  limit?: number
  offset?: number
}): Promise<AdminCourseList> {
  const limit = Math.min(Math.max(params.limit ?? 20, 1), 100)
  const offset = Math.max(params.offset ?? 0, 0)

  const conditions = []
  if (params.instructor_id) conditions.push(eq(courses.instructor_id, params.instructor_id))
  if (params.status) conditions.push(eq(courses.status, params.status as 'draft' | 'active' | 'completed'))

  const where = conditions.length > 0 ? and(...conditions) : undefined

  const totalRows = await db.select({ value: count() }).from(courses).where(where)

  const rows = await db
    .select({
      id: courses.id,
      title: courses.title,
      status: courses.status,
      instructor_email: users.email,
      created_at: courses.created_at,
      session_count: count(courseSessions.id),
      avg_participants: sql<number>`COALESCE(AVG(${sessionSummaries.total_participants}), 0)`,
    })
    .from(courses)
    .leftJoin(users, eq(courses.instructor_id, users.id))
    .leftJoin(courseSessions, eq(courseSessions.course_id, courses.id))
    .leftJoin(sessionSummaries, eq(sessionSummaries.session_id, courseSessions.id))
    .where(where)
    .groupBy(courses.id, users.email)
    .orderBy(sql`${courses.created_at} DESC`)
    .limit(limit)
    .offset(offset)

  return {
    data: rows.map((row) => ({
      id: row.id,
      title: row.title,
      status: row.status,
      instructor_email: row.instructor_email ?? null,
      created_at: row.created_at,
      session_count: Number(row.session_count),
      avg_participants: Math.round(Number(row.avg_participants) * 100) / 100,
    })),
    total: totalRows[0]?.value ?? 0,
    limit,
    offset,
  }
}