'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS = [
  { href: '/', label: 'Inicio', d: 'M3 10.5 12 3l9 7.5V21H3z' },
  { href: '/tasks', label: 'Tareas', d: 'M4 6h16M4 12h16M4 18h10' },
  { href: '/schedule', label: 'Horario', d: 'M4 6h16v14H4zM8 3v4M16 3v4M4 10h16' },
  { href: '/study', label: 'Estudio', d: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' },
  { href: '/finance', label: 'Finanzas', d: 'M3 17 9 11l4 4 7-8M21 7v5h-5' },
  { href: '/notes', label: 'Notas', d: 'M5 4h9l5 5v11H5zM14 4v5h5' },
  { href: '/metrics', label: 'Métricas', d: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
  { href: '/settings', label: 'Ajustes', d: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-2-4-2 1-2-1-1-2h-4l-1 2-2 1-2-1-2 4 2 1v1l-2 1 2 4 2-1 2 1 1 2h4l1-2 2-1 2 1 2-4-2-1z' },
]

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className="h-5 w-5">
    <path d={d} />
  </svg>
)

export function Nav() {
  const path = usePathname()
  const active = (href: string) => (href === '/' ? path === '/' : path.startsWith(href))

  return (
    <>
      {/* lateral en escritorio */}
      <nav className="fixed top-0 left-0 hidden h-full w-56 flex-col gap-1 border-r border-neutral-200 bg-white p-3 md:flex dark:border-neutral-800 dark:bg-neutral-900">
        <p className="px-2 py-3 text-sm font-semibold">Mi día a día</p>
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active(l.href) ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${
              active(l.href)
                ? 'bg-blue-50 font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800'
            }`}
          >
            <Icon d={l.d} />
            {l.label}
          </Link>
        ))}
      </nav>

      {/* inferior en móvil */}
      <nav className="fixed bottom-0 z-40 flex w-full items-stretch justify-between border-t border-neutral-200 bg-white px-1 pb-[env(safe-area-inset-bottom)] md:hidden dark:border-neutral-800 dark:bg-neutral-900">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-label={l.label}
            aria-current={active(l.href) ? 'page' : undefined}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] ${
              active(l.href) ? 'text-blue-600 dark:text-blue-400' : 'text-neutral-500 dark:text-neutral-400'
            }`}
          >
            <Icon d={l.d} />
            {l.label}
          </Link>
        ))}
      </nav>
    </>
  )
}
