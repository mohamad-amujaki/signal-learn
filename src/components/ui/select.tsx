import { cn } from '../../lib/utils'

export interface ToastData {
  id: number
  title: string
  description?: string
  variant?: 'default' | 'success' | 'error'
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {}

export function Select({ className, children, ...props }: SelectProps) {
  return (
    <select
      className={cn(
        'h-10 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-clay/40 disabled:opacity-50',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  )
}