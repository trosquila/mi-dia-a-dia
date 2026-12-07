const money = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })

export const fmtMoney = (n: number) => money.format(Number.isFinite(n) ? n : 0)

export const fmtDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }) : '—'

export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })

export const fmtMinutes = (min: number) => {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return h ? `${h}h ${m}m` : `${m}m`
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Clave 'YYYY-MM-DD' en hora LOCAL. Una fecha sin hora ('2026-12-07') se lee como medianoche local,
 *  no UTC: si no, un usuario en UTC+1 ve "mañana" a las 00:30. */
export const dayKey = (d: Date | string) => {
  const date = typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T00:00:00`) : new Date(d)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export const isToday = (iso?: string) => !!iso && dayKey(iso) === dayKey(new Date())

export const startOfDay = (d = new Date()) => {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export const startOfWeek = (d = new Date()) => {
  const x = startOfDay(d)
  const diff = (x.getDay() + 6) % 7 // lunes = 0
  x.setDate(x.getDate() - diff)
  return x
}

export const lastNDays = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const d = startOfDay()
    d.setDate(d.getDate() - (n - 1 - i))
    return d
  })

export const startOfMonth = (d = new Date()) => {
  const x = startOfDay(d)
  x.setDate(1)
  return x
}
