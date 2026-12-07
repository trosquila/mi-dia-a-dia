'use client'

import { useEffect, type ReactNode } from 'react'

const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(' ')

export const Button = ({
  children,
  variant = 'primary',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) => (
  <button
    {...props}
    className={cx(
      'inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50',
      variant === 'primary' && 'bg-blue-600 text-white hover:bg-blue-700',
      variant === 'ghost' && 'border border-neutral-200 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800',
      variant === 'danger' && 'border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950',
      className
    )}
  >
    {children}
  </button>
)

export const Card = ({ children, className }: { children: ReactNode; className?: string }) => (
  <section
    className={cx(
      'rounded-xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900',
      className
    )}
  >
    {children}
  </section>
)

export const CardTitle = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <header className="mb-3 flex items-center justify-between gap-2">
    <h2 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">{children}</h2>
    {action}
  </header>
)

export const Badge = ({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'good' | 'warn' | 'bad' }) => (
  <span
    className={cx(
      'rounded-full px-2 py-0.5 text-[11px] font-medium',
      tone === 'neutral' && 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300',
      tone === 'good' && 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
      tone === 'warn' && 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
      tone === 'bad' && 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
    )}
  >
    {children}
  </span>
)

export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="py-6 text-center text-sm text-neutral-500 dark:text-neutral-400">{children}</p>
)

export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="block text-sm">
    <span className="mb-1 block text-neutral-600 dark:text-neutral-400">{label}</span>
    {children}
  </label>
)

const inputClass =
  'w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-neutral-700 dark:bg-neutral-950'

export const Input = (props: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input {...props} className={cx(inputClass, props.className)} />
)

export const Select = (props: React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...props} className={cx(inputClass, props.className)} />
)

export const Textarea = (props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea {...props} className={cx(inputClass, props.className)} />
)

export const Modal = ({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) => {
  // Esc closes: one listener, no dependency on a portal or focus trap.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl dark:bg-neutral-900"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-4 text-lg font-semibold">{title}</h2>
        {children}
      </div>
    </div>
  )
}

export const PageHeader = ({ title, children }: { title: string; children?: ReactNode }) => (
  <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-xl font-semibold">{title}</h1>
    <div className="flex items-center gap-2">{children}</div>
  </header>
)
