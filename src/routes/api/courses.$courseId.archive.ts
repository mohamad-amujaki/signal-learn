import { createFileRoute } from '@tanstack/react-router'
import { archiveCourse } from '#/server/services/course.service'
import { APIError, errorResponse } from '#/server/utils/errors'
import { authMiddleware } from '#/server/middleware/auth'

export const Route = createFileRoute('/api/courses/$courseId/archive')({
  server: {
    middleware: [authMiddleware],
    handlers: {
      POST: async ({ params, context }) => {
        try {
          const user = context?.user
          if (!user) return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Authentication required'))
          await archiveCourse(params.courseId, user.id)
          return new Response(null, { status: 204 })
        } catch (error) {
          return errorResponse(error)
        }
      },
    },
  },
})
