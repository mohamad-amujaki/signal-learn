import { createFileRoute } from '@tanstack/react-router'
import { getSessionForTeacher } from '#/server/services/session.service'
import { getDashboardSummary } from '#/server/services/statusEvent.service'
import { APIError, errorResponse } from '#/server/utils/errors'
import { authMiddleware } from '#/server/middleware/auth'

export const Route = createFileRoute('/api/courses/$courseId/sessions/$sessionId/status-summary')({
  server: {
    middleware: [authMiddleware],
    handlers: {
      GET: async ({ params, context }) => {
        try {
          const user = context?.user
          if (!user) {
            return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Authentication required'))
          }
          await getSessionForTeacher(params.courseId, params.sessionId, user.id)

          const dashboard = await getDashboardSummary(params.sessionId)

          return new Response(
            JSON.stringify({
              session_id: dashboard.session_id,
              red_count: dashboard.red_count,
              yellow_count: dashboard.yellow_count,
              green_count: dashboard.green_count,
              total_participants: dashboard.total_participants,
              active_participants: dashboard.active_participants,
              elapsed_seconds: dashboard.elapsed_seconds,
              last_updated: dashboard.last_updated.toISOString(),
            }),
            {
              status: 200,
              headers: {
                'Content-Type': 'application/json',
                'Cache-Control': 'no-cache, must-revalidate',
              },
            },
          )
        } catch (error) {
          return errorResponse(error)
        }
      },
    },
  },
})