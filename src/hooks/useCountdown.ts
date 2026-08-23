import { useEffect, useState } from 'react'

const AUTO_RESET_SECONDS = 5 * 60

export function useCountdown(resetKey: number) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)

  useEffect(() => {
    if (resetKey === 0) {
      setSecondsLeft(null)
      return
    }
    setSecondsLeft(AUTO_RESET_SECONDS)
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev === null) return null
        if (prev <= 1) {
          clearInterval(id)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(id)
  }, [resetKey])

  return { secondsLeft, total: AUTO_RESET_SECONDS }
}

export function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}