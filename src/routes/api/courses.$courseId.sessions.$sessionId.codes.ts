import { createFileRoute } from '@tanstack/react-router'
import { getSessionForTeacher } from '#/server/services/session.service'
import { createJoinCode, generateAutoCode, listJoinCodes, validateCodeFormat } from '#/server/services/joinCode.service'
import { APIError, errorResponse } from '#/server/utils/errors'
import { authMiddleware } from '#/server/middleware/auth'

export const Route = createFileRoute('/api/courses/$courseId/sessions/$sessionId/codes')({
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

          const codes = await listJoinCodes(params.sessionId)

          return new Response(
            JSON.stringify({
              data: codes.map((code) => ({
                ...code,
                generated_at: code.generated_at.toISOString(),
                revoked_at: code.revoked_at ? code.revoked_at.toISOString() : null,
              })),
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          )
        } catch (error) {
          return errorResponse(error)
        }
      },

      POST: async ({ request, params, context }) => {
        try {
          const user = context?.user
          if (!user) {
            return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Authentication required'))
          }
          await getSessionForTeacher(params.courseId, params.sessionId, user.id)

          const body = (await request.json()) as Record<string, unknown>
          const rawCode = typeof body.code === 'string' ? body.code : undefined
          const autoGenerate = body.auto_generate === true || !rawCode

          let code: string
          let isCustom: boolean
          if (autoGenerate) {
            code = await generateAutoCode(params.sessionId)
            isCustom = false
          } else {
            code = validateCodeFormat(rawCode!)
            isCustom = true
          }

          const created = await createJoinCode(params.sessionId, code, isCustom, user.id)

          return new Response(
            JSON.stringify({
              ...created,
              generated_at: created.generated_at.toISOString(),
              revoked_at: created.revoked_at ? created.revoked_at.toISOString() : null,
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