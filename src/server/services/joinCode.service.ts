import { and, desc, eq, sql } from 'drizzle-orm'
import { v4 as uuidv4 } from 'uuid'
import { db } from '../db'
import { joinCodes } from '../db/schema'
import { APIError } from '../utils/errors'

const AUTO_CODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const AUTO_CODE_LETTERS = 4
const AUTO_CODE_DIGITS = 3

function randomLetters(count: number): string {
  let result = ''
  for (let i = 0; i < count; i++) {
    result += AUTO_CODE_ALPHABET[Math.floor(Math.random() * AUTO_CODE_ALPHABET.length)]
  }
  return result
}

function randomDigits(count: number): string {
  return String(Math.floor(Math.random() * 10 ** count)).padStart(count, '0')
}

export function generateAutoCodeString(): string {
  return `${randomLetters(AUTO_CODE_LETTERS)}-${randomDigits(AUTO_CODE_DIGITS)}`
}

export async function generateAutoCode(sessionId: string): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generateAutoCodeString()
    const existing = await db
      .select({ id: joinCodes.id })
      .from(joinCodes)
      .where(and(eq(joinCodes.session_id, sessionId), eq(joinCodes.code, code)))
      .limit(1)
    if (!existing[0]) return code
  }
  throw new APIError(500, 'CODE_GENERATION_FAILED', 'Failed to generate a unique join code')
}

const CODE_REGEX = /^[A-Z0-9]+(-[A-Z0-9]+)*$/

export function validateCodeFormat(code: string): string {
  const normalized = code.trim().toUpperCase()
  if (normalized.length < 3 || normalized.length > 50) {
    throw new APIError(400, 'VALIDATION_ERROR', 'code must be 3-50 characters')
  }
  if (!CODE_REGEX.test(normalized)) {
    throw new APIError(400, 'VALIDATION_ERROR', 'code may only contain letters, numbers, and hyphens')
  }
  return normalized
}

export interface JoinCodeResult {
  id: string
  session_id: string
  code: string
  is_custom: boolean
  status: 'active' | 'revoked'
  generated_at: Date
  usage_count: number
  revoked_at: Date | null
}

export async function createJoinCode(
  sessionId: string,
  code: string,
  isCustom: boolean,
  userId: string,
): Promise<JoinCodeResult> {
  const existing = await db
    .select({ id: joinCodes.id })
    .from(joinCodes)
    .where(and(eq(joinCodes.session_id, sessionId), eq(joinCodes.code, code)))
    .limit(1)
  if (existing[0]) {
    throw new APIError(400, 'CODE_ALREADY_EXISTS', 'A code with this value already exists for this session')
  }

  const id = uuidv4()
  await db.insert(joinCodes).values({
    id,
    session_id: sessionId,
    code,
    is_custom: isCustom,
    status: 'active',
    created_by: userId,
  })

  const [created] = await db.select().from(joinCodes).where(eq(joinCodes.id, id)).limit(1)
  if (!created) {
    throw new APIError(500, 'CREATE_FAILED', 'Failed to create join code')
  }
  return created
}

export async function listJoinCodes(sessionId: string) {
  return db
    .select({
      id: joinCodes.id,
      code: joinCodes.code,
      status: joinCodes.status,
      usage_count: joinCodes.usage_count,
      generated_at: joinCodes.generated_at,
      revoked_at: joinCodes.revoked_at,
    })
    .from(joinCodes)
    .where(eq(joinCodes.session_id, sessionId))
    .orderBy(desc(joinCodes.generated_at))
}

export interface UpdateJoinCodeResult {
  id: string
  code: string
  status: 'active' | 'revoked'
  revoked_at: Date | null
}

export async function updateJoinCodeStatus(codeId: string, status: string): Promise<UpdateJoinCodeResult> {
  if (status !== 'active' && status !== 'revoked') {
    throw new APIError(400, 'VALIDATION_ERROR', "status must be 'active' or 'revoked'")
  }

  const now = new Date()
  const revokedAt = status === 'revoked' ? now : null

  const [existing] = await db.select().from(joinCodes).where(eq(joinCodes.id, codeId)).limit(1)
  if (!existing) {
    throw new APIError(404, 'CODE_NOT_FOUND', 'Join code not found')
  }

  await db
    .update(joinCodes)
    .set({ status, revoked_at: revokedAt, updated_at: now })
    .where(eq(joinCodes.id, codeId))

  return {
    id: existing.id,
    code: existing.code,
    status: status as 'active' | 'revoked',
    revoked_at: revokedAt,
  }
}

export async function incrementCodeUsage(codeId: string): Promise<void> {
  await db
    .update(joinCodes)
    .set({ usage_count: sql`${joinCodes.usage_count} + 1` })
    .where(eq(joinCodes.id, codeId))
}