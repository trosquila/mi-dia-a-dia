'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface Settings {
  finnhubKey: string
  googleKey: string
  theme: 'light' | 'dark'
  notify: boolean
  notifyTime: string
}

interface SettingsStore extends Settings {
  set: (patch: Partial<Settings>) => void
}

// Preferencias locales: no viajan al servidor porque no hay servidor.
export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      finnhubKey: '',
      googleKey: '',
      theme: 'light',
      notify: false,
      notifyTime: '20:00',
      set: (patch) => set(patch),
    }),
    { name: 'mi-dia-a-dia-settings' }
  )
)
