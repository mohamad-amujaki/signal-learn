import { createFileRoute } from '@tanstack/react-router'
import { getSessionSummary } from '#/server/services/session.service'
import { APIError, errorResponse } from '#/server/utils/errors'
import { authMiddleware } from '#/server/middleware/auth'

export const Route = createFileRoute('/api/courses/$courseId/sessions/$sessionId/summary')({
  server: {
    middleware: [authMiddleware],
    handlers: {
      GET: async ({ params, context }) => {
        try {
          const user = context?.user
          if (!user) {
            return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Authentication required'))
          }

          const summary = await getSessionSummary(params.sessionId, user.id)

          return new Response(
            JSON.stringify({
              ...summary,
              created_at: summary.created_at.toISOString(),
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