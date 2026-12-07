'use client'

import { useEffect } from 'react'
import { useSettings } from '@/store/settings'

/** Aplica el tema elegido en /settings al <html>. */
export function ThemeSync() {
  const theme = useSettings((s) => s.theme)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  return null
}
