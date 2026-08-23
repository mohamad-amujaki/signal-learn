import { createFileRoute } from '@tanstack/react-router'
import { listAdminCourses } from '#/server/services/stats.service'
import { APIError, errorResponse } from '#/server/utils/errors'
import { authMiddleware } from '#/server/middleware/auth'

export const Route = createFileRoute('/api/admin/courses')({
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
          const instructorId = url.searchParams.get('instructor_id') ?? undefined
          const status = url.searchParams.get('status') ?? undefined
          if (status && !['draft', 'active', 'completed'].includes(status)) {
            return errorResponse(
              new APIError(400, 'VALIDATION_ERROR', "status must be 'draft', 'active', or 'completed'"),
            )
          }
          const limitRaw = url.searchParams.get('limit')
          const offsetRaw = url.searchParams.get('offset')
          const limit = limitRaw ? Number(limitRaw) : 20
          const offset = offsetRaw ? Number(offsetRaw) : 0

          const result = await listAdminCourses({ instructor_id: instructorId, status, limit, offset })

          return new Response(
            JSON.stringify({
              ...result,
              data: result.data.map((row) => ({ ...row, created_at: row.created_at.toISOString() })),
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