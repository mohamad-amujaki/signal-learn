import { createFileRoute } from '@tanstack/react-router'
import { createStatusEvent } from '#/server/services/statusEvent.service'
import { APIError, errorResponse } from '#/server/utils/errors'

export const Route = createFileRoute('/api/status-events')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as Record<string, unknown>
          if (typeof body.participant_id !== 'string' || !body.participant_id) {
            return errorResponse(new APIError(400, 'VALIDATION_ERROR', 'participant_id is required'))
          }
          if (typeof body.status !== 'string') {
            return errorResponse(new APIError(400, 'VALIDATION_ERROR', 'status is required'))
          }

          const event = await createStatusEvent(body.participant_id, body.status)

          return new Response(
            JSON.stringify({
              event_id: event.event_id,
              participant_id: event.participant_id,
              status: event.status,
              triggered_at: event.triggered_at.toISOString(),
              auto_reset_at: event.auto_reset_at.toISOString(),
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          )
        } catch (error) {
          if (error instanceof APIError && error.statusCode === 429) {
            return Response.json(
              { error: { code: error.code, message: error.message } },
              { status: 429, headers: { 'Retry-After': '1' } },
            )
          }
          return errorResponse(error)
        }
      },
    },
  },
})