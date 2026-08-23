import { createFileRoute } from '@tanstack/react-router'
import { verifyToken } from '#/server/utils/jwt'
import { APIError, errorResponse } from '#/server/utils/errors'

function buildClearCookie(): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `refresh_token=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax${secure}`
}

export const Route = createFileRoute('/api/auth/logout')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const header = request.headers.get('authorization')
          const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined

          if (!token) {
            return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Missing authorization header'))
          }

          verifyToken(token)

          return new Response(JSON.stringify({ message: 'Logged out successfully' }), {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              'Set-Cookie': buildClearCookie(),
            },
          })
        } catch (error) {
          return errorResponse(error)
        }
      },
    },
  },
})