import { createFileRoute } from '@tanstack/react-router'
import { getAdminStats } from '#/server/services/stats.service'
import { APIError, errorResponse } from '#/server/utils/errors'
import { authMiddleware } from '#/server/middleware/auth'

export const Route = createFileRoute('/api/admin/stats')({
  server: {
    middleware: [authMiddleware],
    handlers: {
      GET: async ({ request, context }) => {
        try {
          const user = context?.user
          if (!user) {
            return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Authentication required'))
          }
          if (user.role !== 'admin') {
            return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Admin access required'))
          }

          const url = new URL(request.url)
          const periodParam = url.searchParams.get('period')
          if (periodParam && !['day', 'week', 'month'].includes(periodParam)) {
            return errorResponse(new APIError(400, 'VALIDATION_ERROR', "period must be 'day', 'week', or 'month'"))
          }
          const period = (periodParam as 'day' | 'week' | 'month') ?? 'day'

          const stats = await getAdminStats(period)

          return new Response(JSON.stringify(stats), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        } catch (error) {
          return errorResponse(error)
        }
      },
    },
  },
})