export interface ClientUser {
  id: string
  email: string
  name: string | null
  role: 'teacher' | 'admin'
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'))
  return match ? decodeURIComponent(match[1]) : null
}

export function getAccessToken(): string | null {
  return readCookie('sl_access')
}

export function getCurrentUser(): ClientUser | null {
  const raw = readCookie('sl_user')
  if (!raw) return null
  try {
    return JSON.parse(raw) as ClientUser
  } catch {
    return null
  }
}

export function logout(): void {
  document.cookie = 'sl_access=; Path=/; Max-Age=0; SameSite=Lax'
  document.cookie = 'sl_user=; Path=/; Max-Age=0; SameSite=Lax'
  window.location.href = '/'
}

const GOOGLE_OAUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'

export function buildGoogleAuthUrl(origin: string): string {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''
  const redirectUri = import.meta.env.VITE_GOOGLE_REDIRECT_URI ?? `${origin}/api/auth/google`
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'online',
    prompt: 'select_account',
  })
  return `${GOOGLE_OAUTH_URL}?${params.toString()}`
}

export class ApiError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export async function apiFetch<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAccessToken()
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const res = await fetch(path, { ...options, headers })

  if (!res.ok) {
    let message = `Request failed (${res.status})`
    let code = 'UNKNOWN'
    try {
      const body = (await res.json()) as { error?: { code?: string; message?: string } }
      if (body.error?.message) message = body.error.message
      if (body.error?.code) code = body.error.code
    } catch {
      // ignore JSON parse errors
    }
    throw new ApiError(res.status, code, message)
  }

  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}
