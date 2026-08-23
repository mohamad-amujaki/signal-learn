import { createFileRoute } from '@tanstack/react-router'
import { joinByLink } from '#/server/services/participant.service'
import { APIError, errorResponse } from '#/server/utils/errors'

export const Route = createFileRoute('/api/join-by-link')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as Record<string, unknown>
          if (typeof body.session_code !== 'string' || !body.session_code.trim()) {
            return errorResponse(new APIError(400, 'VALIDATION_ERROR', 'session_code is required'))
          }
          const result = await joinByLink(body.session_code, body.name)
          return Response.json(result, { status: 200 })
        } catch (error) {
          return errorResponse(error)
        }
      },
    },
  },
})