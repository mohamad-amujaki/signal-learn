import { createFileRoute } from '@tanstack/react-router'
import { getSessionForTeacher } from '#/server/services/session.service'
import { updateJoinCodeStatus } from '#/server/services/joinCode.service'
import { APIError, errorResponse } from '#/server/utils/errors'
import { authMiddleware } from '#/server/middleware/auth'

export const Route = createFileRoute('/api/courses/$courseId/sessions/$sessionId/codes/$codeId')({
  server: {
    middleware: [authMiddleware],
    handlers: {
      PATCH: async ({ request, params, context }) => {
        try {
          const user = context?.user
          if (!user) {
            return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Authentication required'))
          }
          await getSessionForTeacher(params.courseId, params.sessionId, user.id)

          const body = (await request.json()) as Record<string, unknown>
          const status = body.status
          if (typeof status !== 'string') {
            return errorResponse(new APIError(400, 'VALIDATION_ERROR', 'status is required'))
          }

          const updated = await updateJoinCodeStatus(params.codeId, status)

          return new Response(
            JSON.stringify({
              ...updated,
              revoked_at: updated.revoked_at ? updated.revoked_at.toISOString() : null,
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