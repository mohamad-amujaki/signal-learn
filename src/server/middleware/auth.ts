import { createMiddleware } from '@tanstack/react-start'
import { verifyToken } from '../utils/jwt'
import { APIError, errorResponse } from '../utils/errors'

const PUBLIC_PATHS = ['/join-by-code', '/join-by-link', '/status-events', '/api/auth/google', '/api/join-by-code', '/api/join-by-link', '/api/status-events', '/api/status-info']

export interface AuthUser {
  id: string
  email: string
  role: 'teacher' | 'admin'
}

export const authMiddleware = createMiddleware().server(async ({ request, next }) => {
  const pathname = new URL(request.url).pathname
  const isPublic = PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  )
  const isApi = pathname.startsWith('/api/')

  const header = request.headers.get('authorization')
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined

  let user: AuthUser | undefined

  if (token) {
    try {
      const payload = verifyToken(token)
      user = { id: payload.sub, email: payload.email, role: payload.role }
    } catch {
      if (!isPublic) {
        return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Invalid or expired token'))
      }
    }
  }

  if (!user && !isPublic && isApi) {
    return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Authentication required'))
  }

  return next({ context: { user } })
})
