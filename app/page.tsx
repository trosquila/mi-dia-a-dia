'use client'

import Link from 'next/link'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, nowISO, type Task } from '@/lib/db'
import { Card, CardTitle, Empty, Badge } from '@/components/ui'
import { dayKey, fmtMinutes, fmtMoney, fmtTime, isToday, startOfDay, startOfMonth } from '@/lib/format'

const greeting = () => {
  const h = new Date().getHours()
  return h < 7 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches'
}

const prioTone = (p: Task['priority']) => (p === 'high' ? 'bad' : p === 'medium' ? 'warn' : 'neutral')
const PRIO_LABEL: Record<Task['priority'], string> = { high: 'Alta', medium: 'Media', low: 'Baja' }

export default function Dashboard() {
  const tasks = useLiveQuery(() => db.tasks.toArray(), [])
  const blocks = useLiveQuery(() => db.timeBlocks.toArray(), [])
  const sessions = useLiveQuery(() => db.studySessions.toArray(), [])
  const txs = useLiveQuery(() => db.transactions.toArray(), [])
  const holdings = useLiveQuery(() => db.holdings.toArray(), [])
  const cache = useLiveQuery(() => db.priceCache.toArray(), [])

  const todayTasks = (tasks ?? []).filter((t) => isToday(t.dueDate) && t.status !== 'done')
  const nextBlocks = (blocks ?? [])
    .filter((b) => new Date(b.start) >= new Date())
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 2)

  const studyMinToday = (sessions ?? []).filter((s) => isToday(s.start)).reduce((sum, s) => sum + s.durationMin, 0)

  const month = startOfMonth()
  const monthTxs = (txs ?? []).filter((t) => new Date(t.date) >= month)
  const balance = monthTxs.reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0)

  const doneToday = (tasks ?? []).filter((t) => t.status === 'done' && isToday(t.updatedAt)).length

  // Variación de cartera con el último precio cacheado: el dashboard no pide red para cargar en <1s.
  const priced = (holdings ?? []).map((h) => ({
    cost: h.quantity * h.avgBuyPrice,
    value: h.quantity * (cache?.find((c) => c.symbol === h.symbol.toUpperCase())?.price ?? h.avgBuyPrice),
  }))
  const invested = priced.reduce((s, p) => s + p.cost, 0)
  const variation = invested ? ((priced.reduce((s, p) => s + p.value, 0) - invested) / invested) * 100 : 0

  const streak = (() => {
    const days = new Set((sessions ?? []).map((s) => dayKey(s.start)))
    let n = 0
    const d = startOfDay()
    if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1)
    while (days.has(dayKey(d))) {
      n++
      d.setDate(d.getDate() - 1)
    }
    return n
  })()

  const complete = (t: Task) => db.tasks.update(t.id, { status: 'done', updatedAt: nowISO() })

  return (
    <div className="space-y-3">
      <header className="pt-1">
        <h1 className="text-xl font-semibold">{greeting()}</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          {new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
      </header>

      <Card>
        <CardTitle
          action={
            <Link href="/tasks" className="text-xs text-blue-600 dark:text-blue-400">
              Ver todas
            </Link>
          }
        >
          Hoy
        </CardTitle>
        {!tasks ? (
          <p className="text-sm text-neutral-400">Cargando…</p>
        ) : todayTasks.length === 0 ? (
          <Empty>Nada para hoy. Disfruta.</Empty>
        ) : (
          <ul className="space-y-2">
            {todayTasks.slice(0, 5).map((t) => (
              <li key={t.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={false}
                  onChange={() => complete(t)}
                  aria-label={`Completar ${t.title}`}
                  className="h-4 w-4 accent-blue-600"
                />
                <span className="flex-1 truncate text-sm">{t.title}</span>
                <Badge tone={prioTone(t.priority)}>{PRIO_LABEL[t.priority]}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardTitle>Próximo</CardTitle>
        {nextBlocks.length === 0 ? (
          <Empty>Sin bloques próximos.</Empty>
        ) : (
          <ul className="space-y-2">
            {nextBlocks.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">{b.title}</span>
                <span className="shrink-0 text-neutral-500 dark:text-neutral-400">
                  {fmtTime(b.start)}–{fmtTime(b.end)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Card>
          <CardTitle>Estudio hoy</CardTitle>
          <p className="text-2xl font-semibold">{fmtMinutes(studyMinToday)}</p>
          <Link href="/study" className="mt-2 inline-block text-xs text-blue-600 dark:text-blue-400">
            Cronómetro →
          </Link>
        </Card>

        <Card>
          <CardTitle>Saldo mes</CardTitle>
          <p className={`text-2xl font-semibold ${balance < 0 ? 'text-red-600 dark:text-red-400' : ''}`}>{fmtMoney(balance)}</p>
          <Link href="/finance" className="mt-2 inline-block text-xs text-blue-600 dark:text-blue-400">
            Finanzas →
          </Link>
        </Card>
      </div>

      <Card>
        <CardTitle
          action={
            <Link href="/metrics" className="text-xs text-blue-600 dark:text-blue-400">
              Métricas
            </Link>
          }
        >
          Rápido
        </CardTitle>
        <dl className="grid grid-cols-3 gap-2 text-center">
          <div>
            <dt className="text-[11px] text-neutral-500 dark:text-neutral-400">Hechas hoy</dt>
            <dd className="text-lg font-semibold">{doneToday}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-neutral-500 dark:text-neutral-400">Racha</dt>
            <dd className="text-lg font-semibold">{streak} d</dd>
          </div>
          <div>
            <dt className="text-[11px] text-neutral-500 dark:text-neutral-400">Cartera</dt>
            <dd
              className={`text-lg font-semibold ${
                variation > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : variation < 0
                    ? 'text-red-600 dark:text-red-400'
                    : ''
              }`}
            >
              {invested ? `${variation >= 0 ? '+' : ''}${variation.toFixed(1)}%` : '—'}
            </dd>
          </div>
        </dl>
      </Card>

      {/* alta rápida: tres accesos, sin duplicar formularios */}
      <div className="fixed right-4 bottom-20 z-30 flex flex-col items-end gap-2 md:bottom-6">
        <Link href="/tasks" className="rounded-full bg-blue-600 px-4 py-3 text-sm font-medium text-white shadow-lg">
          + Tarea
        </Link>
        <Link
          href="/finance"
          className="rounded-full bg-white px-4 py-2 text-xs font-medium text-neutral-700 shadow dark:bg-neutral-800 dark:text-neutral-200"
        >
          + Gasto
        </Link>
        <Link
          href="/notes"
          className="rounded-full bg-white px-4 py-2 text-xs font-medium text-neutral-700 shadow dark:bg-neutral-800 dark:text-neutral-200"
        >
          + Nota
        </Link>
      </div>
    </div>
  )
}
