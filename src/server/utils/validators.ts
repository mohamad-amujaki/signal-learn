import { APIError } from './errors'

export interface CourseInput {
  title?: unknown
  description?: unknown
  date?: unknown
  start_time?: unknown
  duration_minutes?: unknown
  allow_anonymous?: unknown
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/

export function assertDateNotPast(date: string): void {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const [y, m, d] = date.split('-').map(Number)
  const parsed = new Date(Date.UTC(y, m - 1, d))
  const todayUtc = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()))

  if (parsed.getTime() < todayUtc.getTime()) {
    throw new APIError(400, 'VALIDATION_ERROR', 'date must be today or in the future')
  }
}

export function validateCourseInput(data: CourseInput): {
  title: string
  description: string | null
  date: string
  start_time: string
  duration_minutes: number
  allow_anonymous: boolean
} {
  const { title, description, date, start_time, duration_minutes, allow_anonymous } = data

  if (typeof title !== 'string' || title.trim().length < 1 || title.trim().length > 255) {
    throw new APIError(400, 'VALIDATION_ERROR', 'title is required and must be 1-255 characters')
  }

  if (description !== undefined && description !== null && typeof description !== 'string') {
    throw new APIError(400, 'VALIDATION_ERROR', 'description must be a string')
  }

  if (typeof date !== 'string' || !DATE_REGEX.test(date)) {
    throw new APIError(400, 'VALIDATION_ERROR', 'date must be in YYYY-MM-DD format')
  }
  assertDateNotPast(date)

  if (typeof start_time !== 'string' || !TIME_REGEX.test(start_time)) {
    throw new APIError(400, 'VALIDATION_ERROR', 'start_time must be in HH:MM:SS format')
  }

  if (
    typeof duration_minutes !== 'number' ||
    !Number.isInteger(duration_minutes) ||
    duration_minutes < 30 ||
    duration_minutes > 120
  ) {
    throw new APIError(400, 'VALIDATION_ERROR', 'duration_minutes must be an integer between 30 and 120')
  }

  if (allow_anonymous !== undefined && typeof allow_anonymous !== 'boolean') {
    throw new APIError(400, 'VALIDATION_ERROR', 'allow_anonymous must be a boolean')
  }

  return {
    title: title.trim(),
    description: typeof description === 'string' && description.trim() ? description.trim() : null,
    date,
    start_time,
    duration_minutes,
    allow_anonymous: allow_anonymous === true,
  }
}

export type ValidatedCourseInput = ReturnType<typeof validateCourseInput>

export function validatePatchCourseInput(data: Record<string, unknown>): Partial<ValidatedCourseInput> {
  const patch: Partial<ValidatedCourseInput> = {}

  if ('title' in data) {
    const title = data.title
    if (typeof title !== 'string' || title.trim().length < 1 || title.trim().length > 255) {
      throw new APIError(400, 'VALIDATION_ERROR', 'title must be 1-255 characters')
    }
    patch.title = title.trim()
  }

  if ('description' in data) {
    const description = data.description
    if (description !== null && typeof description !== 'string') {
      throw new APIError(400, 'VALIDATION_ERROR', 'description must be a string')
    }
    patch.description = typeof description === 'string' && description.trim() ? description.trim() : null
  }

  if ('date' in data) {
    const date = data.date
    if (typeof date !== 'string' || !DATE_REGEX.test(date)) {
      throw new APIError(400, 'VALIDATION_ERROR', 'date must be in YYYY-MM-DD format')
    }
    assertDateNotPast(date)
    patch.date = date
  }

  if ('start_time' in data) {
    const start_time = data.start_time
    if (typeof start_time !== 'string' || !TIME_REGEX.test(start_time)) {
      throw new APIError(400, 'VALIDATION_ERROR', 'start_time must be in HH:MM:SS format')
    }
    patch.start_time = start_time
  }

  if ('duration_minutes' in data) {
    const duration_minutes = data.duration_minutes
    if (
      typeof duration_minutes !== 'number' ||
      !Number.isInteger(duration_minutes) ||
      duration_minutes < 30 ||
      duration_minutes > 120
    ) {
      throw new APIError(400, 'VALIDATION_ERROR', 'duration_minutes must be an integer between 30 and 120')
    }
    patch.duration_minutes = duration_minutes
  }

  if ('allow_anonymous' in data) {
    const allow_anonymous = data.allow_anonymous
    if (typeof allow_anonymous !== 'boolean') {
      throw new APIError(400, 'VALIDATION_ERROR', 'allow_anonymous must be a boolean')
    }
    patch.allow_anonymous = allow_anonymous
  }

  return patch
}