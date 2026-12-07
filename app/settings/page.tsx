'use client'

import { useState } from 'react'
import { Card, CardTitle, Button, Field, Input, Select, PageHeader, Badge } from '@/components/ui'
import { useSettings } from '@/store/settings'
import { exportBackup, importBackup } from '@/lib/backup'
import { db } from '@/lib/db'

export default function SettingsPage() {
  const s = useSettings()
  const [msg, setMsg] = useState('')

  const download = async () => {
    const json = await exportBackup()
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `mi-dia-a-dia-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setMsg('Backup descargado.')
  }

  const restore = async (file: File) => {
    if (!confirm('Esto reemplaza TODOS tus datos actuales por los del backup. ¿Seguir?')) return
    try {
      const n = await importBackup(await file.text())
      setMsg(`${n} registros importados.`)
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'No se pudo importar el archivo.')
    }
  }

  const wipe = async () => {
    if (!confirm('¿Borrar todos los datos de este dispositivo? No se puede deshacer.')) return
    await Promise.all([
      db.tasks.clear(),
      db.timeBlocks.clear(),
      db.studySessions.clear(),
      db.notes.clear(),
      db.transactions.clear(),
      db.holdings.clear(),
      db.simulatedHoldings.clear(),
      db.priceCache.clear(),
    ])
    setMsg('Datos borrados.')
  }

  return (
    <div className="space-y-3">
      <PageHeader title="Ajustes" />

      <Card>
        <CardTitle>Tema</CardTitle>
        <Field label="Apariencia">
          <Select value={s.theme} onChange={(e) => s.set({ theme: e.target.value as 'light' | 'dark' })}>
            <option value="light">Claro</option>
            <option value="dark">Oscuro</option>
          </Select>
        </Field>
      </Card>

      <Card>
        <CardTitle>Recordatorios</CardTitle>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={s.notify}
            onChange={(e) => s.set({ notify: e.target.checked })}
            className="h-4 w-4 accent-blue-600"
          />
          Avisarme con un resumen diario
        </label>
        {s.notify && (
          <div className="mt-3">
            <Field label="Hora del resumen">
              <Input type="time" value={s.notifyTime} onChange={(e) => s.set({ notifyTime: e.target.value })} />
            </Field>
            <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
              Sin servidor de notificaciones: el aviso usa las notificaciones locales del navegador y solo mientras la app
              esté abierta.
            </p>
          </div>
        )}
      </Card>

      <Card>
        <CardTitle>Claves de API</CardTitle>
        <div className="space-y-3">
          <Field label="Finnhub (acciones y ETF)">
            <Input
              type="password"
              placeholder="c1234567890abcdef"
              value={s.finnhubKey}
              onChange={(e) => s.set({ finnhubKey: e.target.value.trim() })}
              autoComplete="off"
            />
          </Field>
          <Field label="Google (opcional, solo importación manual)">
            <Input
              type="password"
              placeholder="No se usa todavía"
              value={s.googleKey}
              onChange={(e) => s.set({ googleKey: e.target.value.trim() })}
              autoComplete="off"
            />
          </Field>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Las claves se guardan <strong>solo en este navegador</strong> (localStorage) y viajan al proveedor en cada
            consulta. Al no haber backend, cualquier script servido por esta web podría leerlas: no uses una clave con
            permisos ni facturación que no puedas rotar. Las criptomonedas no necesitan clave (CoinGecko).
          </p>
        </div>
      </Card>

      <Card>
        <CardTitle>Datos</CardTitle>
        <div className="flex flex-wrap gap-2">
          <Button onClick={download}>Exportar backup JSON</Button>
          <label className="inline-flex cursor-pointer items-center rounded-lg border border-neutral-200 px-3 py-2 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800">
            Importar backup
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) restore(f)
                e.target.value = ''
              }}
            />
          </label>
          <Button variant="danger" onClick={wipe}>
            Borrar todo
          </Button>
        </div>
        {msg && <p className="mt-3 text-sm text-blue-600 dark:text-blue-400">{msg}</p>}
      </Card>

      <Card>
        <CardTitle>Acerca de</CardTitle>
        <p className="text-sm">
          <strong>Mi día a día</strong> — PWA local-first de gestión personal. Todos los datos viven en tu dispositivo
          (IndexedDB): no hay cuentas, ni servidor, ni telemetría.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge>Next.js 16</Badge>
          <Badge>Dexie 4</Badge>
          <Badge>Sin backend</Badge>
        </div>
        <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-400">
          Código abierto: <span className="font-mono">https://github.com/trosquila/mi-dia-a-dia</span>
        </p>
      </Card>
    </div>
  )
}
