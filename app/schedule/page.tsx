'use client'

import { useState, useMemo, useCallback } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type TimeBlock, type BlockType, uid, nowISO } from '@/lib/db'
import { fmtDate, fmtTime, startOfWeek, dayKey, isToday } from '@/lib/format'
import { Button, Card, CardTitle, Badge, Empty, Field, Input, Select, Modal, PageHeader } from '@/components/ui'

const TYPE_COLORS: Record<BlockType, string> = {
  study: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  gym: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  class: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  work: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
  other: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
}

const TYPE_LABELS: Record<BlockType, string> = {
  study: 'Estudio',
  gym: 'Gimnasio',
  class: 'Clase',
  work: 'Trabajo',
  other: 'Otro',
}

const DAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

export default function SchedulePage() {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()))
  const [modalOpen, setModalOpen] = useState(false)
  const [editingBlock, setEditingBlock] = useState<TimeBlock | null>(null)
  const [importResult, setImportResult] = useState<string | null>(null)

  const allBlocks = useLiveQuery(() => db.timeBlocks.orderBy('start').toArray()) ?? []

  const weekDays = useMemo(() =>
    Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart)
      d.setDate(d.getDate() + i)
      return d
    }),
    [weekStart]
  )

  const blocksByDay = useMemo(() => {
    const map: Record<string, TimeBlock[]> = {}
    weekDays.forEach(d => { map[dayKey(d)] = [] })
    allBlocks.forEach(b => {
      const k = dayKey(b.start)
      if (map[k]) map[k].push(b)
    })
    Object.values(map).forEach(arr => arr.sort((a, b) => a.start.localeCompare(b.start)))
    return map
  }, [allBlocks, weekDays])

  const goPrevWeek = () => setWeekStart(w => { const d = new Date(w); d.setDate(d.getDate() - 7); return d })
  const goNextWeek = () => setWeekStart(w => { const d = new Date(w); d.setDate(d.getDate() + 7); return d })
  const goToday = () => setWeekStart(startOfWeek(new Date()))

  const openCreate = (dayKeyStr?: string) => {
    const d = dayKeyStr ? new Date(dayKeyStr + 'T00:00:00') : new Date()
    setEditingBlock({
      id: '',
      title: '',
      start: d.toISOString().slice(0, 16),
      end: new Date(d.getTime() + 3600000).toISOString().slice(0, 16),
      type: 'study',
      source: 'manual',
    })
    setModalOpen(true)
  }

  const openEdit = (block: TimeBlock) => {
    setEditingBlock(block)
    setModalOpen(true)
  }

  const handleSave = async () => {
    if (!editingBlock) return
    const { id, title, start, end, type, recurring, source } = editingBlock
    if (!title.trim() || !start || !end || new Date(start) >= new Date(end)) return
    const data: TimeBlock = {
      id: id || uid(),
      title: title.trim(),
      start: new Date(start).toISOString(),
      end: new Date(end).toISOString(),
      type,
      recurring: recurring ?? null,
      source: source ?? 'manual',
    }
    await db.timeBlocks.put(data)
    setModalOpen(false)
    setEditingBlock(null)
  }

  const handleDelete = async (block: TimeBlock) => {
    if (block.source === 'google-calendar') return
    if (!confirm('¿Eliminar este bloque?')) return
    await db.timeBlocks.delete(block.id)
  }

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    const events = parseICS(text)
    if (events.length === 0) {
      setImportResult('0 eventos importados')
      return
    }
    await db.transaction('rw', db.timeBlocks, async () => {
      for (const ev of events) {
        await db.timeBlocks.put({
          id: uid(),
          title: ev.title,
          start: ev.start,
          end: ev.end,
          type: 'other',
          source: 'google-calendar',
        })
      }
    })
    setImportResult(`${events.length} eventos importados`)
    e.currentTarget.value = ''
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Semana">
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={goPrevWeek} aria-label="Semana anterior">←</Button>
          <Button variant="ghost" onClick={goToday} aria-label="Esta semana">Hoy</Button>
          <Button variant="ghost" onClick={goNextWeek} aria-label="Semana siguiente">→</Button>
        </div>
      </PageHeader>

      <div className="flex items-center gap-2 mb-2">
        <Button onClick={() => openCreate()}><span className="text-lg">+</span> Nuevo bloque</Button>
        <label className="cursor-pointer">
          <Button variant="ghost">Importar .ics</Button>
          <input type="file" accept=".ics" onChange={handleImport} className="sr-only" aria-label="Importar archivo .ics" />
        </label>
        {importResult && <span className="text-sm text-emerald-600 dark:text-emerald-400">{importResult}</span>}
      </div>

      <div className="grid gap-3 sm:grid-cols-7">
        {weekDays.map((day, idx) => (
          <DayColumn
            key={dayKey(day)}
            day={day}
            label={DAY_LABELS[idx]}
            blocks={blocksByDay[dayKey(day)] || []}
            isToday={isToday(day.toISOString())}
            onCreate={() => openCreate(dayKey(day))}
            onEdit={openEdit}
            onDelete={handleDelete}
          />
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => { setModalOpen(false); setEditingBlock(null) }} title={editingBlock?.id ? 'Editar bloque' : 'Nuevo bloque'}>
        {editingBlock && (
          <form onSubmit={e => { e.preventDefault(); handleSave() }} className="space-y-3">
            <Field label="Título">
              <Input value={editingBlock.title} onChange={e => setEditingBlock({ ...editingBlock, title: e.target.value })} required />
            </Field>
            <Field label="Día">
              <Select value={dayKey(editingBlock.start)} onChange={e => setEditingBlock({ ...editingBlock, start: e.target.value + 'T' + editingBlock.start.slice(11, 16), end: e.target.value + 'T' + editingBlock.end.slice(11, 16) })}>
                {weekDays.map(d => <option key={dayKey(d)} value={dayKey(d)}>{DAY_LABELS[weekDays.indexOf(d)]} {fmtDate(dayKey(d))}</option>)}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Inicio">
                <Input type="time" value={editingBlock.start.slice(11, 16)} onChange={e => setEditingBlock({ ...editingBlock, start: editingBlock.start.slice(0, 11) + e.target.value })} />
              </Field>
              <Field label="Fin">
                <Input type="time" value={editingBlock.end.slice(11, 16)} onChange={e => setEditingBlock({ ...editingBlock, end: editingBlock.end.slice(0, 11) + e.target.value })} />
              </Field>
            </div>
            <Field label="Tipo">
              <Select value={editingBlock.type} onChange={e => setEditingBlock({ ...editingBlock, type: e.target.value as BlockType })}>
                <option value="study">Estudio</option>
                <option value="gym">Gimnasio</option>
                <option value="class">Clase</option>
                <option value="work">Trabajo</option>
                <option value="other">Otro</option>
              </Select>
            </Field>
            <Field label="Repetir">
              <Select value={editingBlock.recurring ?? ''} onChange={e => setEditingBlock({ ...editingBlock, recurring: (e.target.value as 'daily' | 'weekly') || null })}>
                <option value="">No repetir</option>
                <option value="daily">Diario</option>
                <option value="weekly">Semanal</option>
              </Select>
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => { setModalOpen(false); setEditingBlock(null) }}>Cancelar</Button>
              <Button type="submit">{editingBlock.id ? 'Guardar' : 'Crear'}</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}

function DayColumn({ day, label, blocks, isToday, onCreate, onEdit, onDelete }: {
  day: Date
  label: string
  blocks: TimeBlock[]
  isToday: boolean
  onCreate: () => void
  onEdit: (b: TimeBlock) => void
  onDelete: (b: TimeBlock) => void
}) {
  return (
    <Card className={cx(isToday && 'ring-2 ring-blue-500')}>
      <div className="flex items-center justify-between mb-3">
        <span className={cx('font-medium', isToday && 'text-blue-600 dark:text-blue-400')}>
          {label} {fmtDate(dayKey(day))}
        </span>
        <Button variant="ghost" onClick={onCreate} aria-label="Añadir bloque"><span className="text-lg">+</span></Button>
      </div>
      {blocks.length === 0 ? (
        <Empty>Sin bloques</Empty>
      ) : (
        <ul className="space-y-2" role="list">
          {blocks.map(b => (
            <li key={b.id} className={cx(TYPE_COLORS[b.type], 'rounded-lg p-3')}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium truncate">{b.title}</p>
                  <p className="text-xs opacity-80">{fmtTime(b.start)} – {fmtTime(b.end)}</p>
                  {b.recurring && <span className="mt-1 inline-block"><Badge tone="neutral">{b.recurring === 'daily' ? 'Diario' : 'Semanal'}</Badge></span>}
                  {b.source === 'google-calendar' && <span className="mt-1 inline-block"><Badge tone="warn">Google</Badge></span>}
                </div>
                <div className="flex items-center gap-1">
                  {b.source !== 'google-calendar' && (
                    <>
                      <Button variant="ghost" onClick={() => onEdit(b)} aria-label="Editar" className="p-1">✎</Button>
                      <Button variant="danger" onClick={() => onDelete(b)} aria-label="Eliminar" className="p-1">🗑</Button>
                    </>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(' ')

function parseICS(text: string): { title: string; start: string; end: string }[] {
  const events: { title: string; start: string; end: string }[] = []
  let current: Partial<{ title: string; start: string; end: string }> = {}
  let inEvent = false

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (trimmed === 'BEGIN:VEVENT') { inEvent = true; current = {}; continue }
    if (trimmed === 'END:VEVENT') {
      if (current.title && current.start && current.end) events.push(current as any)
      inEvent = false; continue
    }
    if (!inEvent) continue
    if (trimmed.startsWith('SUMMARY:')) current.title = trimmed.slice(8)
    else if (trimmed.startsWith('DTSTART:')) current.start = parseICSDate(trimmed.slice(8))
    else if (trimmed.startsWith('DTEND:')) current.end = parseICSDate(trimmed.slice(8))
  }
  return events
}

function parseICSDate(s: string): string {
  // YYYYMMDDTHHMMSSZ or YYYYMMDD
  if (s.length === 8) return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8) + 'T00:00:00.000Z'
  if (s.length >= 15) {
    const y = s.slice(0, 4), m = s.slice(4, 6), d = s.slice(6, 8)
    const hh = s.slice(9, 11), mm = s.slice(11, 13), ss = s.slice(13, 15)
    return `${y}-${m}-${d}T${hh}:${mm}:${ss}.000Z`
  }
  return new Date().toISOString()
}