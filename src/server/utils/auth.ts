import jwt from 'jsonwebtoken'
import { APIError } from './errors'

const GOOGLE_CERTS_URL = 'https://www.googleapis.com/oauth2/v1/certs'
const GOOGLE_ISSUERS: [string, ...string[]] = [
  'https://accounts.google.com',
  'accounts.google.com',
]

let cachedCerts: Record<string, string> | null = null
let certsFetchedAt = 0
const CERTS_TTL_MS = 60 * 60 * 1000 // 1 hour

export interface GoogleUserInfo {
  sub: string
  email: string
  name: string
  picture: string
}

async function fetchGoogleCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() - certsFetchedAt < CERTS_TTL_MS) {
    return cachedCerts
  }

  const res = await fetch(GOOGLE_CERTS_URL)
  if (!res.ok) {
    throw new APIError(500, 'GOOGLE_PROVIDER_ERROR', 'Failed to fetch Google certificates')
  }

  cachedCerts = (await res.json()) as Record<string, string>
  certsFetchedAt = Date.now()
  return cachedCerts
}

function getGoogleClientId(): string {
  const clientId = process.env.GOOGLE_CLIENT_ID
  if (!clientId) {
    throw new APIError(500, 'MISSING_CONFIG', 'GOOGLE_CLIENT_ID is not configured')
  }
  return clientId
}

async function getGoogleClientSecret(): Promise<string> {
  const secret = process.env.GOOGLE_CLIENT_SECRET
  if (!secret) {
    throw new APIError(500, 'MISSING_CONFIG', 'GOOGLE_CLIENT_SECRET is not configured')
  }
  return secret
}

/**
 * Exchanges an OAuth authorization code for Google tokens.
 * Returns the id_token on success, throws APIError on failure.
 */
export async function exchangeGoogleCode(
  code: string,
  redirectUri: string,
): Promise<{ idToken: string; accessToken: string; refreshToken?: string; expiresIn: number }> {
  const clientId = getGoogleClientId()
  const clientSecret = await getGoogleClientSecret()

  const params = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
  })

  let res: Response
  try {
    res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params,
    })
  } catch {
    throw new APIError(500, 'GOOGLE_PROVIDER_ERROR', 'Failed to reach Google OAuth provider')
  }

  if (!res.ok) {
    throw new APIError(400, 'INVALID_CODE', 'Invalid authorization code')
  }

  const data = (await res.json()) as {
    id_token?: string
    access_token?: string
    refresh_token?: string
    expires_in?: number
  }

  if (!data.id_token || !data.access_token) {
    throw new APIError(400, 'INVALID_CODE', 'Google response missing tokens')
  }

  return {
    idToken: data.id_token,
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresIn: data.expires_in ?? 3600,
  }
}

/**
 * Verifies a Google ID token and extracts the user profile.
 * Throws APIError(401) on invalid, tampered, or expired tokens.
 */
export async function verifyGoogleToken(idToken: string): Promise<GoogleUserInfo> {
  const clientId = getGoogleClientId()

  try {
    const decoded = jwt.decode(idToken, { complete: true })
    const kid = decoded?.header?.kid
    if (!kid) {
      throw new Error('Missing token key id')
    }

    const certs = await fetchGoogleCerts()
    const cert = certs[kid]
    if (!cert) {
      throw new Error('Google certificate not found')
    }

    const payload = jwt.verify(idToken, cert, {
      algorithms: ['RS256'],
      audience: clientId,
      issuer: GOOGLE_ISSUERS,
    })

    if (typeof payload === 'string') {
      throw new Error('Invalid token payload')
    }

    const p = payload as jwt.JwtPayload
    if (!p.sub || !p.email) {
      throw new Error('Token missing sub or email claim')
    }

    return {
      sub: p.sub,
      email: p.email,
      name: p.name ?? '',
      picture: p.picture ?? '',
    }
  } catch (error) {
    if (error instanceof APIError) throw error
    throw new APIError(401, 'INVALID_GOOGLE_TOKEN', 'Invalid or expired Google token')
  }
}