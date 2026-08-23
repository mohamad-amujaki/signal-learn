import { createFileRoute } from '@tanstack/react-router'
import { archiveSession } from '#/server/services/session.service'
import { APIError, errorResponse } from '#/server/utils/errors'
import { authMiddleware } from '#/server/middleware/auth'

export const Route = createFileRoute('/api/courses/$courseId/sessions/$sessionId/archive')({
  server: {
    middleware: [authMiddleware],
    handlers: {
      POST: async ({ params, context }) => {
        try {
          const user = context?.user
          if (!user) return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Authentication required'))
          await archiveSession(params.courseId, params.sessionId, user.id)
          return new Response(null, { status: 204 })
        } catch (error) {
          return errorResponse(error)
        }
      },
    },
  },
})
