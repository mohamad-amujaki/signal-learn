import { Outlet, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/session/$id')({
  component: SessionLayout,
})

function SessionLayout() {
  return <Outlet />
}
