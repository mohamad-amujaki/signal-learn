import { createFileRoute } from '@tanstack/react-router'
import { getParticipantSessionInfo } from '#/server/services/statusInfo.service'
import { errorResponse } from '#/server/utils/errors'

export const Route = createFileRoute('/api/status-info/$participantId')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        try {
          const result = await getParticipantSessionInfo(params.participantId)
          return Response.json(result, { status: 200 })
        } catch (error) {
          return errorResponse(error)
        }
      },
    },
  },
})