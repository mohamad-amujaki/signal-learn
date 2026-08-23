import { createFileRoute } from '@tanstack/react-router'
import { joinByCode } from '#/server/services/participant.service'
import { APIError, errorResponse } from '#/server/utils/errors'

export const Route = createFileRoute('/api/join-by-code')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as Record<string, unknown>
          if (typeof body.code !== 'string' || !body.code.trim()) {
            return errorResponse(new APIError(400, 'VALIDATION_ERROR', 'code is required'))
          }
          const result = await joinByCode(body.code, body.name)
          return Response.json(result, { status: 200 })
        } catch (error) {
          return errorResponse(error)
        }
      },
    },
  },
})