import { and, count, desc, eq, isNull } from 'drizzle-orm'
import { v4 as uuidv4 } from 'uuid'
import { db } from '../db'
import { courseSessions, courses } from '../db/schema'
import { APIError } from '../utils/errors'
import { assertDateNotPast, type validateCourseInput } from '../utils/validators'

type ValidatedCourseInput = ReturnType<typeof validateCourseInput>
type CourseStatus = 'draft' | 'active' | 'completed'

const SESSION_CODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const SESSION_CODE_LETTERS = 3
const SESSION_CODE_DIGITS = 3

export function generateSessionCode(): string {
  let letters = ''
  for (let i = 0; i < SESSION_CODE_LETTERS; i++) {
    letters += SESSION_CODE_ALPHABET[Math.floor(Math.random() * SESSION_CODE_ALPHABET.length)]
  }
  const digits = String(Math.floor(Math.random() * 1000)).padStart(SESSION_CODE_DIGITS, '0')
  return `SIGNAL-${letters}-${digits}`
}

export async function generateUniqueSessionCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generateSessionCode()
    const existing = await db
      .select({ id: courses.id })
      .from(courses)
      .where(eq(courses.session_code, code))
      .limit(1)
    if (!existing[0]) return code
  }
  throw new APIError(500, 'CODE_GENERATION_FAILED', 'Failed to generate a unique session code')
}

export interface CreateCourseResult {
  id: string
  instructor_id: string
  title: string
  description: string | null
  date: string
  start_time: string
  duration_minutes: number
  session_code: string
  allow_anonymous: boolean
  status: CourseStatus
  created_at: Date
}

export async function createCourse(
  instructorId: string,
  input: ValidatedCourseInput,
): Promise<CreateCourseResult> {
  const sessionCode = await generateUniqueSessionCode()
  const id = uuidv4()

  await db.insert(courses).values({
    id,
    instructor_id: instructorId,
    title: input.title,
    description: input.description,
    date: input.date,
    start_time: input.start_time,
    duration_minutes: input.duration_minutes,
    session_code: sessionCode,
    allow_anonymous: input.allow_anonymous,
    status: 'draft',
  })

  const [created] = await db.select().from(courses).where(eq(courses.id, id)).limit(1)
  if (!created) {
    throw new APIError(500, 'CREATE_FAILED', 'Failed to create course')
  }
  return created
}

export interface ListCoursesParams {
  status?: CourseStatus
  limit?: number
  offset?: number
}

export async function listCourses(
  instructorId: string,
  params: ListCoursesParams = {},
): Promise<{ data: Array<Record<string, unknown>>; total: number; limit: number; offset: number }> {
  const limit = Math.min(Math.max(params.limit ?? 20, 1), 100)
  const offset = Math.max(params.offset ?? 0, 0)

  const conditions = [eq(courses.instructor_id, instructorId), isNull(courses.deleted_at)]
  if (params.status) {
    conditions.push(eq(courses.status, params.status))
  }

  const totalRow = await db
    .select({ value: count() })
    .from(courses)
    .where(and(...conditions))

  const rows = await db
    .select({
      id: courses.id,
      title: courses.title,
      status: courses.status,
      date: courses.date,
      duration_minutes: courses.duration_minutes,
      session_code: courses.session_code,
      created_at: courses.created_at,
    })
    .from(courses)
    .where(and(...conditions))
    .orderBy(desc(courses.created_at))
    .limit(limit)
    .offset(offset)

  return {
    data: rows.map((row) => ({ ...row, created_at: row.created_at.toISOString() })),
    total: totalRow[0]?.value ?? 0,
    limit,
    offset,
  }
}

export async function getCourseForUpdate(courseId: string, instructorId: string) {
  const [row] = await db
    .select()
    .from(courses)
    .where(and(eq(courses.id, courseId), isNull(courses.deleted_at)))
    .limit(1)

  if (!row) {
    throw new APIError(404, 'COURSE_NOT_FOUND', 'Course not found')
  }
  if (row.instructor_id !== instructorId) {
    throw new APIError(401, 'UNAUTHORIZED', 'You do not own this course')
  }
  return row
}

export interface UpdateCourseResult {
  id: string
  title: string
  description: string | null
  date: string
  start_time: string
  duration_minutes: number
  allow_anonymous: boolean
  status: CourseStatus
  version: number
  updated_at: Date
}

export async function updateCourse(
  courseId: string,
  instructorId: string,
  input: Partial<ValidatedCourseInput>,
  version: number,
): Promise<UpdateCourseResult> {
  const course = await getCourseForUpdate(courseId, instructorId)

  if (course.status !== 'draft') {
    throw new APIError(400, 'COURSE_NOT_EDITABLE', 'Only draft courses can be updated')
  }

  if (input.date && course.date !== input.date) {
    assertDateNotPast(input.date)
  }

  const patch: Record<string, unknown> = {}
  for (const key of [
    'title',
    'description',
    'date',
    'start_time',
    'duration_minutes',
    'allow_anonymous',
  ] as const) {
    if (input[key] !== undefined) patch[key] = input[key]
  }
  patch.version = course.version + 1

  const result = await db
    .update(courses)
    .set(patch)
    .where(and(eq(courses.id, courseId), eq(courses.version, version)))
    .limit(1)

  if (result[0].affectedRows === 0) {
    throw new APIError(409, 'VERSION_CONFLICT', 'Course was modified by another request')
  }

  const [updated] = await db
    .select({
      id: courses.id,
      title: courses.title,
      description: courses.description,
      date: courses.date,
      start_time: courses.start_time,
      duration_minutes: courses.duration_minutes,
      allow_anonymous: courses.allow_anonymous,
      status: courses.status,
      version: courses.version,
      updated_at: courses.updated_at,
    })
    .from(courses)
    .where(eq(courses.id, courseId))
    .limit(1)

  if (!updated) {
    throw new APIError(404, 'COURSE_NOT_FOUND', 'Course not found')
  }
  return { ...updated, updated_at: updated.updated_at }
}

export async function deleteCourse(courseId: string, instructorId: string): Promise<void> {
  const course = await getCourseForUpdate(courseId, instructorId)

  await db
    .update(courses)
    .set({ deleted_at: new Date(), version: course.version + 1 })
    .where(and(eq(courses.id, courseId), eq(courses.version, course.version)))

  return undefined
}

export async function archiveCourse(courseId: string, instructorId: string): Promise<void> {
  const course = await getCourseForUpdate(courseId, instructorId)
  const [activeSession] = await db
    .select({ id: courseSessions.id })
    .from(courseSessions)
    .where(and(eq(courseSessions.course_id, courseId), eq(courseSessions.is_active, true), isNull(courseSessions.deleted_at)))
    .limit(1)

  if (activeSession) {
    throw new APIError(400, 'COURSE_HAS_ACTIVE_SESSION', 'Akhiri session aktif sebelum mengarsipkan course')
  }

  await db
    .update(courses)
    .set({ status: 'completed', version: course.version + 1 })
    .where(and(eq(courses.id, courseId), eq(courses.version, course.version)))
}
