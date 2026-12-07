'use client'

import { useState, useMemo, useCallback } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Task, type TaskStatus, type Priority, type SubTask, uid, nowISO } from '@/lib/db'
import { dayKey, fmtDate, isToday } from '@/lib/format'
import { Button, Card, CardTitle, Badge, Empty, Field, Input, Select, Textarea, Modal, PageHeader } from '@/components/ui'

const STATUS_LABELS: Record<TaskStatus, string> = { todo: 'Pendiente', doing: 'En curso', done: 'Hecho' }
const PRIORITY_LABELS: Record<Priority, string> = { low: 'Baja', medium: 'Media', high: 'Alta' }
const PRIORITY_TONES: Record<Priority, 'neutral' | 'good' | 'warn' | 'bad'> = { low: 'neutral', medium: 'warn', high: 'bad' }

export default function TasksPage() {
  const tasks = useLiveQuery(() => db.tasks.orderBy('createdAt').reverse().toArray(), [])
  const [filterStatus, setFilterStatus] = useState<TaskStatus | 'all'>('all')
  const [filterPriority, setFilterPriority] = useState<Priority | 'all'>('all')
  const [filterText, setFilterText] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  type Draft = { title: string; notes: string; status: TaskStatus; priority: Priority; dueDate: string; subtasks: SubTask[]; tags: string[]; tagsText: string }
const [draft, setDraft] = useState<Draft>({ title: '', notes: '', status: 'todo', priority: 'medium', dueDate: '', subtasks: [], tags: [], tagsText: '' })

  const filteredTasks = useMemo(() => {
    if (!tasks) return []
    return tasks.filter(t => {
      if (filterStatus !== 'all' && t.status !== filterStatus) return false
      if (filterPriority !== 'all' && t.priority !== filterPriority) return false
      if (filterText && !t.title.toLowerCase().includes(filterText.toLowerCase()) && !t.notes?.toLowerCase().includes(filterText.toLowerCase())) return false
      return true
    })
  }, [tasks, filterStatus, filterPriority, filterText])

  const openCreate = useCallback(() => {
    setDraft({ title: '', notes: '', status: 'todo', priority: 'medium', dueDate: '', subtasks: [], tags: [], tagsText: '' })
    setEditingId(null)
    setModalOpen(true)
  }, [])

  const openEdit = useCallback((task: Task) => {
    setDraft({
      title: task.title,
      notes: task.notes ?? '',
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate ?? '',
      subtasks: task.subtasks,
      tags: task.tags,
      tagsText: task.tags.join(', ')
    })
    setEditingId(task.id)
    setModalOpen(true)
  }, [])

  const saveTask = async () => {
    if (!draft.title.trim()) return
    const tags = draft.tagsText.split(',').map(s => s.trim()).filter(Boolean)
    const data = {
      title: draft.title.trim(),
      notes: draft.notes.trim() || undefined,
      status: draft.status,
      priority: draft.priority,
      dueDate: draft.dueDate || undefined,
      subtasks: draft.subtasks,
      tags,
      updatedAt: nowISO()
    }
    if (editingId) {
      await db.tasks.update(editingId, data)
    } else {
      await db.tasks.add({ ...data, id: uid(), createdAt: nowISO() })
    }
    setModalOpen(false)
  }

  const deleteTask = async (id: string) => {
    if (confirm('¿Borrar esta tarea?')) await db.tasks.delete(id)
  }

  const toggleSubtask = async (task: Task, subId: string) => {
    const subtasks = task.subtasks.map(s => s.id === subId ? { ...s, done: !s.done } : s)
    await db.tasks.update(task.id, { subtasks, updatedAt: nowISO() })
  }

  const addSubtask = async (task: Task, title: string) => {
    const subtasks = [...task.subtasks, { id: uid(), title, done: false }]
    await db.tasks.update(task.id, { subtasks, updatedAt: nowISO() })
  }

  const split15 = async (task: Task) => {
    if (task.subtasks.some(s => s.title === 'Primer paso: 15 min')) return
    await addSubtask(task, 'Primer paso: 15 min')
  }

  const subtaskProgress = (subtasks: SubTask[]) => {
    const done = subtasks.filter(s => s.done).length
    return `${done}/${subtasks.length}`
  }

  const statusBadge = (status: TaskStatus) => (
    <Badge tone={status === 'done' ? 'good' : status === 'doing' ? 'warn' : 'neutral'}>{STATUS_LABELS[status]}</Badge>
  )

  const priorityBadge = (priority: Priority) => (
    <Badge tone={PRIORITY_TONES[priority]}>{PRIORITY_LABELS[priority]}</Badge>
  )

  if (tasks === undefined) return <p className="py-6 text-center text-neutral-500">Cargando…</p>

  return (
    <div className="p-4 max-w-3xl mx-auto">
      <PageHeader title="Tareas">
        <Button onClick={openCreate}>Nueva tarea</Button>
      </PageHeader>

      <Card className="mb-4">
        <div className="flex flex-wrap gap-2">
          <Select value={filterStatus} onChange={e => setFilterStatus(e.target.value as TaskStatus | 'all')} className="w-36">
            <option value="all">Todos</option>
            <option value="todo">Pendiente</option>
            <option value="doing">En curso</option>
            <option value="done">Hecho</option>
          </Select>
          <Select value={filterPriority} onChange={e => setFilterPriority(e.target.value as Priority | 'all')} className="w-36">
            <option value="all">Prioridad</option>
            <option value="low">Baja</option>
            <option value="medium">Media</option>
            <option value="high">Alta</option>
          </Select>
          <Input
            placeholder="Buscar…"
            value={filterText}
            onChange={e => setFilterText(e.target.value)}
            className="flex-1 min-w-[150px]"
          />
        </div>
      </Card>

      {filteredTasks.length === 0 ? (
        <Empty>No hay tareas{filterText || filterStatus !== 'all' || filterPriority !== 'all' ? ' con esos filtros' : ''}.</Empty>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map(task => {
            const isExpanded = expandedId === task.id
            const due = task.dueDate ? fmtDate(task.dueDate) : null
            const overdue = !!task.dueDate && task.status !== 'done' && dayKey(task.dueDate) < dayKey(new Date())

            return (
              <Card key={task.id} className={isExpanded ? 'pb-2' : ''}>
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={task.status === 'done'}
                    onChange={() => db.tasks.update(task.id, { status: task.status === 'done' ? 'todo' : 'done', updatedAt: nowISO() })}
                    className="mt-1 h-4 w-4"
                    aria-label={task.status === 'done' ? 'Marcar pendiente' : 'Marcar hecha'}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className={cx('font-medium', task.status === 'done' && 'line-through text-neutral-400')}>{task.title}</h3>
                      {statusBadge(task.status)}
                      {priorityBadge(task.priority)}
                      {due && <Badge tone={overdue ? 'bad' : 'neutral'}>{due}{overdue && ' ⚠'}</Badge>}
                    </div>
                    {task.notes && <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2">{task.notes}</p>}
                    {task.tags.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {task.tags.map(tag => <Badge key={tag} tone="neutral">{tag}</Badge>)}
                      </div>
                    )}

                    {isExpanded && (
                      <div className="mt-3 space-y-2 border-t pt-3">
                        <div className="flex items-center justify-between text-sm text-neutral-500">
                          <span>
                            {task.subtasks.length > 0
                              ? `Subtareas (${subtaskProgress(task.subtasks)})`
                              : 'Sin subtareas'}
                          </span>
                          <Button variant="ghost" onClick={() => split15(task)}>Dividir en 15 min</Button>
                        </div>
                        {task.subtasks.length > 0 && (
                          <div>
                            <ul className="mt-2 space-y-1">
                              {task.subtasks.map(sub => (
                                <li key={sub.id} className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={sub.done}
                                    onChange={() => toggleSubtask(task, sub.id)}
                                    className="h-4 w-4"
                                  />
                                  <span className={cx('text-sm', sub.done && 'line-through text-neutral-400')}>{sub.title}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <div className="flex gap-2">
                          <Button variant="ghost" onClick={() => openEdit(task)}>Editar</Button>
                          <Button variant="danger" onClick={() => deleteTask(task.id)}>Borrar</Button>
                        </div>
                      </div>
                    )}

                    {!isExpanded && task.subtasks.length > 0 && (
                      <p className="mt-1 text-xs text-neutral-500">Subtareas: {subtaskProgress(task.subtasks)} — Click para expandir</p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setExpandedId(isExpanded ? null : task.id)}
                  className="absolute top-3 right-3 p-1 text-neutral-400 hover:text-neutral-600"
                  aria-label={isExpanded ? 'Contraer' : 'Expandir'}
                >
                  {isExpanded ? '▲' : '▼'}
                </button>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Editar tarea' : 'Nueva tarea'}>
        <div className="space-y-4">
          <Field label="Título">
            <Input value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} required />
          </Field>
          <Field label="Notas">
            <Textarea value={draft.notes} onChange={e => setDraft({ ...draft, notes: e.target.value })} rows={3} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Estado">
              <Select value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value as TaskStatus })}>
                <option value="todo">Pendiente</option>
                <option value="doing">En curso</option>
                <option value="done">Hecho</option>
              </Select>
            </Field>
            <Field label="Prioridad">
              <Select value={draft.priority} onChange={e => setDraft({ ...draft, priority: e.target.value as Priority })}>
                <option value="low">Baja</option>
                <option value="medium">Media</option>
                <option value="high">Alta</option>
              </Select>
            </Field>
          </div>
          <Field label="Fecha límite">
            <Input type="date" value={draft.dueDate} onChange={e => setDraft({ ...draft, dueDate: e.target.value })} />
          </Field>
          <Field label="Tags (separados por comas)">
            <Input value={draft.tagsText} onChange={e => setDraft({ ...draft, tagsText: e.target.value })} placeholder="trabajo, urgente, casa" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button onClick={saveTask}>Guardar</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(' ')