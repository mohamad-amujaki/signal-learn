import jwt from 'jsonwebtoken'
import { APIError } from './errors'

const ACCESS_TOKEN_TTL = '1h'
const REFRESH_TOKEN_TTL = '7d'
const ISSUER = 'signal-learn'

export interface TokenPayload {
  sub: string
  email: string
  role: 'teacher' | 'admin'
  iat?: number
  exp?: number
  iss?: string
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    throw new APIError(500, 'MISSING_CONFIG', 'JWT_SECRET is not configured')
  }
  return secret
}

export function generateTokens(userId: string, email: string, role: TokenPayload['role']): TokenPair {
  const secret = getJwtSecret()

  const accessToken = jwt.sign({ email, role }, secret, {
    subject: userId,
    issuer: ISSUER,
    expiresIn: ACCESS_TOKEN_TTL,
  })

  const refreshToken = jwt.sign({ email, role }, secret, {
    subject: userId,
    issuer: ISSUER,
    expiresIn: REFRESH_TOKEN_TTL,
  })

  return { accessToken, refreshToken }
}

export function verifyToken(token: string): TokenPayload {
  const secret = getJwtSecret()

  try {
    const decoded = jwt.verify(token, secret, { issuer: ISSUER })

    if (typeof decoded === 'string') {
      throw new APIError(401, 'UNAUTHORIZED', 'Invalid token')
    }

    const payload = decoded as TokenPayload
    if (!payload.sub || !payload.email || !payload.role) {
      throw new APIError(401, 'UNAUTHORIZED', 'Invalid token payload')
    }

    return payload
  } catch (error) {
    if (error instanceof APIError) throw error
    throw new APIError(401, 'UNAUTHORIZED', 'Invalid or expired token')
  }
}