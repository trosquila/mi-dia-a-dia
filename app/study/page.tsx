'use client'

import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Badge, Button, Card, CardTitle, Empty, Field, Input, Modal, PageHeader, Select, Textarea } from '@/components/ui'
import { db, nowISO, uid } from '@/lib/db'
import { dayKey, fmtDate, fmtMinutes, lastNDays, startOfDay, startOfWeek } from '@/lib/format'

const POMODORO = 25 * 60

const hms = (t: number) =>
  [Math.floor(t / 3600), Math.floor((t % 3600) / 60), t % 60]
    .filter((_, i) => i > 0 || t >= 3600)
    .map((n) => String(n).padStart(2, '0'))
    .join(':')

// Días consecutivos hacia atrás; si hoy aún no hay sesión, la racha se cuenta desde ayer.
const racha = (dias: Set<string>) => {
  const d = startOfDay()
  if (!dias.has(dayKey(d))) d.setDate(d.getDate() - 1)
  let n = 0
  while (dias.has(dayKey(d))) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

export default function StudyPage() {
  const sessions = useLiveQuery(() => db.studySessions.orderBy('start').reverse().toArray(), [], [])

  const [secs, setSecs] = useState(0)
  const [running, setRunning] = useState(false)
  const [modo, setModo] = useState<'libre' | 'pomodoro'>('libre')
  const [aviso, setAviso] = useState('')
  const [materia, setMateria] = useState('')

  const [manual, setManual] = useState(false)
  const [mMateria, setMMateria] = useState('')
  const [mFecha, setMFecha] = useState(dayKey(new Date()))
  const [mMinutos, setMMinutos] = useState('30')
  const [mNotas, setMNotas] = useState('')

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setSecs((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [running])

  useEffect(() => {
    if (modo === 'pomodoro' && secs >= POMODORO && running) {
      setRunning(false)
      setAviso('Pomodoro completado: 25 minutos. Descansa 5.')
    }
  }, [secs, modo, running])

  const materias = useMemo(() => [...new Set(sessions.map((s) => s.subject))].sort(), [sessions])

  const hoy = useMemo(() => {
    const k = dayKey(new Date())
    return sessions.filter((s) => dayKey(s.start) === k).reduce((a, s) => a + s.durationMin, 0)
  }, [sessions])

  const semana = useMemo(() => {
    const desde = startOfWeek().getTime()
    return sessions.filter((s) => new Date(s.start).getTime() >= desde).reduce((a, s) => a + s.durationMin, 0)
  }, [sessions])

  const dias = useMemo(
    () => new Set(sessions.filter((s) => s.durationMin > 0).map((s) => dayKey(s.start))),
    [sessions]
  )
  const streak = useMemo(() => racha(dias), [dias])

  const porMateria = useMemo(() => {
    const desde = lastNDays(30)[0].getTime()
    const m = new Map<string, number>()
    for (const s of sessions) {
      if (new Date(s.start).getTime() < desde) continue
      m.set(s.subject, (m.get(s.subject) ?? 0) + s.durationMin)
    }
    return [...m].sort((a, b) => b[1] - a[1])
  }, [sessions])

  const guardarCrono = async () => {
    const min = Math.max(1, Math.round(secs / 60))
    const end = new Date()
    await db.studySessions.add({
      id: uid(),
      subject: materia.trim(),
      start: new Date(end.getTime() - min * 60000).toISOString(),
      end: end.toISOString(),
      durationMin: min,
      method: modo === 'pomodoro' ? 'pomodoro' : 'manual',
    })
    setSecs(0)
    setRunning(false)
    setAviso('')
  }

  const guardarManual = async () => {
    const min = Math.max(1, Math.round(Number(mMinutos) || 0))
    const start = new Date(`${mFecha}T${new Date().toTimeString().slice(0, 5)}`)
    await db.studySessions.add({
      id: uid(),
      subject: mMateria.trim(),
      start: start.toISOString(),
      end: new Date(start.getTime() + min * 60000).toISOString(),
      durationMin: min,
      method: 'manual',
      notes: mNotas.trim() || undefined,
    })
    setManual(false)
    setMMateria('')
    setMMinutos('30')
    setMNotas('')
  }

  const borrar = async (id: string) => {
    if (confirm('¿Borrar esta sesión de estudio?')) await db.studySessions.delete(id)
  }

  const restante = POMODORO - secs

  return (
    <>
      <PageHeader title="Estudio">
        <Button variant="ghost" onClick={() => setManual(true)}>
          Registro manual
        </Button>
      </PageHeader>

      <datalist id="materias">
        {materias.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle action={<Badge tone={modo === 'pomodoro' ? 'warn' : 'neutral'}>{modo === 'pomodoro' ? 'Pomodoro' : 'Libre'}</Badge>}>
            Cronómetro
          </CardTitle>
          <p className="font-mono text-5xl tabular-nums">{hms(secs)}</p>
          {modo === 'pomodoro' && (
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              {restante > 0 ? `Quedan ${hms(restante)}` : 'Pomodoro completado'}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={() => setRunning((r) => !r)} disabled={modo === 'pomodoro' && secs >= POMODORO && !running}>
              {running ? 'Pausar' : 'Iniciar'}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setRunning(false)
                setSecs(0)
                setAviso('')
              }}
            >
              Reiniciar
            </Button>
            <Select
              aria-label="Modo"
              className="w-auto"
              value={modo}
              onChange={(e) => {
                setModo(e.target.value as 'libre' | 'pomodoro')
                setRunning(false)
                setSecs(0)
                setAviso('')
              }}
            >
              <option value="libre">Libre</option>
              <option value="pomodoro">Pomodoro 25 min</option>
            </Select>
          </div>
          {aviso && <p className="mt-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">{aviso}</p>}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Field label="Materia">
                <Input list="materias" value={materia} onChange={(e) => setMateria(e.target.value)} placeholder="p. ej. Álgebra" />
              </Field>
            </div>
            <Button disabled={!materia.trim() || secs < 60} onClick={guardarCrono}>
              Guardar sesión
            </Button>
          </div>
          {secs > 0 && secs < 60 && <p className="mt-2 text-xs text-neutral-500">Mínimo 1 minuto para guardar.</p>}
        </Card>

        <Card>
          <CardTitle>Resumen</CardTitle>
          <dl className="grid grid-cols-3 gap-3 text-center">
            <div>
              <dt className="text-xs text-neutral-500 dark:text-neutral-400">Hoy</dt>
              <dd className="text-lg font-semibold">{fmtMinutes(hoy)}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500 dark:text-neutral-400">Semana</dt>
              <dd className="text-lg font-semibold">{fmtMinutes(semana)}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500 dark:text-neutral-400">Racha</dt>
              <dd className="text-lg font-semibold">{streak} d</dd>
            </div>
          </dl>

          <h3 className="mt-6 mb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
            Últimos 30 días por materia
          </h3>
          {porMateria.length === 0 ? (
            <Empty>Sin sesiones en los últimos 30 días.</Empty>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-neutral-500 dark:text-neutral-400">
                  <th className="py-1 font-medium">Materia</th>
                  <th className="py-1 text-right font-medium">Tiempo</th>
                </tr>
              </thead>
              <tbody>
                {porMateria.map(([m, min]) => (
                  <tr key={m} className="border-t border-neutral-100 dark:border-neutral-800">
                    <td className="py-1.5">{m}</td>
                    <td className="py-1.5 text-right tabular-nums">{fmtMinutes(min)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <Card className="mt-4">
        <CardTitle>Historial</CardTitle>
        {sessions.length === 0 ? (
          <Empty>Aún no hay sesiones.</Empty>
        ) : (
          <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {sessions.slice(0, 20).map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{s.subject}</p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {fmtDate(s.start)} · {fmtMinutes(s.durationMin)} · {s.method === 'pomodoro' ? 'Pomodoro' : 'Manual'}
                    {s.notes ? ` · ${s.notes}` : ''}
                  </p>
                </div>
                <Button variant="danger" aria-label={`Borrar sesión de ${s.subject}`} onClick={() => borrar(s.id)}>
                  Borrar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal open={manual} onClose={() => setManual(false)} title="Registro manual">
        <div className="flex flex-col gap-3">
          <Field label="Materia">
            <Input list="materias" value={mMateria} onChange={(e) => setMMateria(e.target.value)} />
          </Field>
          <Field label="Fecha">
            <Input type="date" value={mFecha} max={dayKey(new Date())} onChange={(e) => setMFecha(e.target.value)} />
          </Field>
          <Field label="Minutos">
            <Input type="number" min={1} value={mMinutos} onChange={(e) => setMMinutos(e.target.value)} />
          </Field>
          <Field label="Notas (opcional)">
            <Textarea rows={3} value={mNotas} onChange={(e) => setMNotas(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setManual(false)}>
              Cancelar
            </Button>
            <Button disabled={!mMateria.trim() || !(Number(mMinutos) >= 1)} onClick={guardarManual}>
              Guardar
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
