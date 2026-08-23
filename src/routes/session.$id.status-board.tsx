import { createFileRoute } from '@tanstack/react-router'
import { StatusBoard } from '../components/student/StatusBoard'

export const Route = createFileRoute('/session/$id/status-board')({
  component: SessionStatusBoard,
})

function SessionStatusBoard() {
  const { id } = Route.useParams()
  return <StatusBoard participantId={id} />
}
