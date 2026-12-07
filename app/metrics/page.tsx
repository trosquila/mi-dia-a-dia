'use client'

import dynamic from 'next/dynamic'
import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/lib/db'
import { Card, CardTitle, Empty, PageHeader } from '@/components/ui'
import { dayKey, fmtMinutes, fmtMoney, lastNDays } from '@/lib/format'

// lazy: Recharts pesa y solo hace falta aquí; el módulo entero entra una sola vez
const loading = () => <p className="py-6 text-center text-sm text-neutral-400">Cargando gráficos…</p>
const TasksChart = dynamic(() => import('@/components/charts').then((m) => m.TasksChart), { ssr: false, loading })
const StudyChart = dynamic(() => import('@/components/charts').then((m) => m.StudyChart), { ssr: false, loading })
const BalanceChart = dynamic(() => import('@/components/charts').then((m) => m.BalanceChart), { ssr: false, loading })

const DAYS = 14

export default function MetricsPage() {
  const tasks = useLiveQuery(() => db.tasks.toArray(), [])
  const sessions = useLiveQuery(() => db.studySessions.toArray(), [])
  const txs = useLiveQuery(() => db.transactions.toArray(), [])

  const days = useMemo(() => lastNDays(DAYS), [])
  const labels = days.map((d) => d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' }))

  const tasksData = useMemo(() => {
    const list = tasks ?? []
    return days.map((d, i) => {
      const k = dayKey(d)
      return {
        day: labels[i],
        hechas: list.filter((t) => t.status === 'done' && dayKey(t.updatedAt) === k).length,
        creadas: list.filter((t) => dayKey(t.createdAt) === k).length,
      }
    })
  }, [tasks, days, labels])

  const studyData = useMemo(() => {
    const list = sessions ?? []
    return days.map((d, i) => ({
      day: labels[i],
      minutos: list.filter((s) => dayKey(s.start) === dayKey(d)).reduce((sum, s) => sum + s.durationMin, 0),
    }))
  }, [sessions, days, labels])

  const balanceData = useMemo(() => {
    const list = txs ?? []
    let running = 0
    return days.map((d, i) => {
      const k = dayKey(d)
      running += list
        .filter((t) => dayKey(t.date) === k)
        .reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0)
      return { day: labels[i], saldo: Math.round(running * 100) / 100 }
    })
  }, [txs, days, labels])

  const bySubject = useMemo(() => {
    const acc = new Map<string, number>()
    for (const s of sessions ?? []) acc.set(s.subject, (acc.get(s.subject) ?? 0) + s.durationMin)
    return [...acc.entries()].sort((a, b) => b[1] - a[1])
  }, [sessions])

  const totalStudy = studyData.reduce((s, d) => s + d.minutos, 0)
  const totalDone = tasksData.reduce((s, d) => s + d.hechas, 0)
  const net = balanceData.at(-1)?.saldo ?? 0

  if (!tasks || !sessions || !txs) return <p className="p-4 text-sm text-neutral-400">Cargando…</p>

  return (
    <div className="space-y-3">
      <PageHeader title="Métricas" />

      <dl className="grid grid-cols-3 gap-2 text-center">
        <Card className="!p-3">
          <dt className="text-[11px] text-neutral-500 dark:text-neutral-400">Hechas {DAYS} d</dt>
          <dd className="text-lg font-semibold">{totalDone}</dd>
        </Card>
        <Card className="!p-3">
          <dt className="text-[11px] text-neutral-500 dark:text-neutral-400">Estudio {DAYS} d</dt>
          <dd className="text-lg font-semibold">{fmtMinutes(totalStudy)}</dd>
        </Card>
        <Card className="!p-3">
          <dt className="text-[11px] text-neutral-500 dark:text-neutral-400">Neto {DAYS} d</dt>
          <dd className="text-lg font-semibold">{fmtMoney(net)}</dd>
        </Card>
      </dl>

      <Card>
        <CardTitle>Productividad (azul = hechas, gris = creadas)</CardTitle>
        <TasksChart data={tasksData} />
      </Card>

      <Card>
        <CardTitle>Estudio por día (minutos)</CardTitle>
        <StudyChart data={studyData} />
      </Card>

      <Card>
        <CardTitle>Saldo acumulado</CardTitle>
        <BalanceChart data={balanceData} />
      </Card>

      <Card>
        <CardTitle>Tiempo por materia (total)</CardTitle>
        {bySubject.length === 0 ? (
          <Empty>Sin sesiones de estudio todavía.</Empty>
        ) : (
          <ul className="space-y-1 text-sm">
            {bySubject.map(([subject, min]) => (
              <li key={subject} className="flex justify-between gap-2">
                <span className="truncate">{subject}</span>
                <span className="shrink-0 text-neutral-500 dark:text-neutral-400">{fmtMinutes(min)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
