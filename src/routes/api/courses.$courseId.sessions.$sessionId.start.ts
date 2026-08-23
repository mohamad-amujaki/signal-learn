import { createFileRoute } from '@tanstack/react-router'
import { startSession } from '#/server/services/session.service'
import { APIError, errorResponse } from '#/server/utils/errors'
import { authMiddleware } from '#/server/middleware/auth'

export const Route = createFileRoute('/api/courses/$courseId/sessions/$sessionId/start')({
  server: {
    middleware: [authMiddleware],
    handlers: {
      POST: async ({ params, context }) => {
        try {
          const user = context?.user
          if (!user) {
            return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Authentication required'))
          }

          const session = await startSession(params.courseId, params.sessionId, user.id)

          return new Response(
            JSON.stringify({
              ...session,
              session_start_time: session.session_start_time.toISOString(),
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          )
        } catch (error) {
          return errorResponse(error)
        }
      },
    },
  },
})