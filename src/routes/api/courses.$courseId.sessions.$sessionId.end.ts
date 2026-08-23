import { createFileRoute } from '@tanstack/react-router'
import { endSession } from '#/server/services/session.service'
import { APIError, errorResponse } from '#/server/utils/errors'
import { authMiddleware } from '#/server/middleware/auth'

export const Route = createFileRoute('/api/courses/$courseId/sessions/$sessionId/end')({
  server: {
    middleware: [authMiddleware],
    handlers: {
      POST: async ({ params, context }) => {
        try {
          const user = context?.user
          if (!user) {
            return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Authentication required'))
          }

          const session = await endSession(params.sessionId, user.id)

          return new Response(
            JSON.stringify({
              session_id: session.session_id,
              is_active: session.is_active,
              session_end_time: session.session_end_time.toISOString(),
              summary: session.summary,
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