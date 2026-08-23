import { createFileRoute } from '@tanstack/react-router'
import { createCourse, listCourses } from '#/server/services/course.service'
import { validateCourseInput } from '#/server/utils/validators'
import { APIError, errorResponse } from '#/server/utils/errors'
import { authMiddleware } from '#/server/middleware/auth'

export const Route = createFileRoute('/api/courses')({
  server: {
    middleware: [authMiddleware],
    handlers: {
      GET: async ({ request, context }) => {
        try {
          const user = context?.user
          if (!user) {
            return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Authentication required'))
          }

          const url = new URL(request.url)
          const statusParam = url.searchParams.get('status')
          if (statusParam && !['draft', 'active', 'completed'].includes(statusParam)) {
            return errorResponse(
              new APIError(400, 'VALIDATION_ERROR', "status must be 'draft', 'active', or 'completed'"),
            )
          }

          const limitRaw = url.searchParams.get('limit')
          const offsetRaw = url.searchParams.get('offset')
          const limit = limitRaw ? Number(limitRaw) : 20
          const offset = offsetRaw ? Number(offsetRaw) : 0

          const result = await listCourses(user.id, {
            status: statusParam as 'draft' | 'active' | 'completed' | undefined,
            limit,
            offset,
          })

          return new Response(JSON.stringify(result), {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store',
            },
          })
        } catch (error) {
          return errorResponse(error)
        }
      },

      POST: async ({ request, context }) => {
        try {
          const user = context?.user
          if (!user) {
            return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Authentication required'))
          }

          const body = (await request.json()) as Record<string, unknown>
          const input = validateCourseInput(body)
          const course = await createCourse(user.id, input)

          return new Response(
            JSON.stringify({
              ...course,
              created_at: course.created_at.toISOString(),
            }),
            { status: 201, headers: { 'Content-Type': 'application/json' } },
          )
        } catch (error) {
          return errorResponse(error)
        }
      },
    },
  },
})
