'use client'

import { useEffect } from 'react'

/** Registra el service worker de la PWA. En dev no se registra para no cachear en caliente. */
export function SwRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // sin SW la app sigue funcionando: solo se pierde el arranque offline
    })
  }, [])

  return null
}
