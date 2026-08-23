import { createFileRoute } from '@tanstack/react-router'
import { logout } from '../lib/auth'

export const Route = createFileRoute('/logout')({
  component: Logout,
})

function Logout() {
  if (typeof window !== 'undefined') {
    logout()
  }
  return null
}