import type { Metadata, Viewport } from 'next'
import { Suspense } from 'react'
import './globals.css'
import { Nav } from '@/components/nav'
import { ThemeSync } from '@/components/theme-sync'
import { SwRegister } from '@/components/sw-register'

export const metadata: Metadata = {
  title: 'Mi día a día',
  description: 'Gestión personal: tareas, horario, estudio, finanzas y notas. Local-first.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Mi día a día' },
}

export const viewport: Viewport = {
  themeColor: '#2563eb',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full">
        <ThemeSync />
        <SwRegister />
        <Nav />
        <main className="mx-auto w-full max-w-3xl p-4 md:pl-60">
          {/* Las páginas leen la hora actual al pintar (saludos, "hoy", rachas): el boundary deja
              que el HTML estático salga primero y el contenido real llegue al hidratar. */}
          <Suspense fallback={<Skeleton />}>{children}</Suspense>
        </main>
      </body>
    </html>
  )
}

/** Esqueleto neutro: evita el flash en blanco mientras hidrata. */
function Skeleton() {
  return (
    <div className="animate-pulse space-y-3" aria-hidden="true">
      <div className="h-14 rounded-xl bg-neutral-200 dark:bg-neutral-800" />
      <div className="h-24 rounded-xl bg-neutral-200 dark:bg-neutral-800" />
      <div className="h-24 rounded-xl bg-neutral-200 dark:bg-neutral-800" />
    </div>
  )
}
