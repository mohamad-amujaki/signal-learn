import { createFileRoute } from '@tanstack/react-router'
import { listTeacherSessions } from '#/server/services/teacher.service'
import { APIError, errorResponse } from '#/server/utils/errors'
import { authMiddleware } from '#/server/middleware/auth'

export const Route = createFileRoute('/api/teacher/sessions')({
  server: {
    middleware: [authMiddleware],
    handlers: {
      GET: async ({ context }) => {
        try {
          const user = context?.user
          if (!user) {
            return errorResponse(new APIError(401, 'UNAUTHORIZED', 'Authentication required'))
          }

          const sessions = await listTeacherSessions(user.id)

          return new Response(
            JSON.stringify({
              data: sessions.map((s) => ({
                session_id: s.session_id,
                course_id: s.course_id,
                course_title: s.course_title,
                session_code: s.session_code,
                is_active: s.is_active,
                session_start_time: s.session_start_time ? s.session_start_time.toISOString() : null,
                session_end_time: s.session_end_time ? s.session_end_time.toISOString() : null,
              })),
            }),
            { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } },
          )
        } catch (error) {
          return errorResponse(error)
        }
      },
    },
  },
})
