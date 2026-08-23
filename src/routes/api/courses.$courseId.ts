import { createFileRoute } from '@tanstack/react-router'
import { deleteCourse, updateCourse } from '#/server/services/course.service'
import { validatePatchCourseInput } from '#/server/utils/validators'
import { APIError, errorResponse } from '#/server/utils/errors'
import { authMiddleware } from '#/server/middleware/auth'

export const Route = createFileRoute('/api/courses/$courseId')({
  server: {
    middleware: [authMiddleware],
    handlers: {
      PATCH: async ({ request, params, context }) => {
        try {
          const user = context?.user
          if (!user) {
            return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Authentication required'))
          }

          const body = (await request.json()) as Record<string, unknown>
          if (!body || Object.keys(body).length === 0) {
            return errorResponse(new APIError(400, 'VALIDATION_ERROR', 'No fields to update'))
          }

          const patchInput = validatePatchCourseInput(body)
          if (Object.keys(patchInput).length === 0) {
            return errorResponse(new APIError(400, 'VALIDATION_ERROR', 'No valid fields to update'))
          }

          const versionRaw = body.version
          if (typeof versionRaw !== 'number' || !Number.isInteger(versionRaw)) {
            return errorResponse(new APIError(400, 'VALIDATION_ERROR', 'version is required for optimistic locking'))
          }

          const course = await updateCourse(params.courseId, user.id, patchInput, versionRaw)

          return new Response(
            JSON.stringify({
              ...course,
              updated_at: course.updated_at.toISOString(),
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          )
        } catch (error) {
          return errorResponse(error)
        }
      },

      DELETE: async ({ params, context }) => {
        try {
          const user = context?.user
          if (!user) {
            return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Authentication required'))
          }

          await deleteCourse(params.courseId, user.id)

          return new Response(null, { status: 204 })
        } catch (error) {
          return errorResponse(error)
        }
      },
    },
  },
})