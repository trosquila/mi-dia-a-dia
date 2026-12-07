'use client'

import { useState, useMemo, useCallback } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import dynamic from 'next/dynamic'
import { db, type Note, uid, nowISO } from '@/lib/db'
import { Button, Card, CardTitle, Badge, Empty, Field, Input, Select, Textarea, Modal, PageHeader } from '@/components/ui'

const Markdown = dynamic<{ children: string }>(
  () => import('react-markdown').then(m => m.default),
  { ssr: false }
)

export default function NotesPage() {
  const notes = useLiveQuery(() => db.notes.orderBy('createdAt').reverse().toArray(), [])
  const [search, setSearch] = useState('')
  const [tagFilter, setTagFilter] = useState<string | null>(null)
  const [editing, setEditing] = useState<Note | null>(null)
  const [formTitle, setFormTitle] = useState('')
  const [formContent, setFormContent] = useState('')
  const [formTags, setFormTags] = useState('')
  const [showPreview, setShowPreview] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const allTags = useMemo(() => {
    const set = new Set<string>()
    notes?.forEach(n => n.tags.forEach(t => set.add(t)))
    return Array.from(set).sort()
  }, [notes])

  const filteredNotes = useMemo(() => {
    if (!notes) return []
    const q = search.toLowerCase().trim()
    return notes.filter(n => {
      const matchSearch = !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
      const matchTag = !tagFilter || n.tags.includes(tagFilter)
      return matchSearch && matchTag
    })
  }, [notes, search, tagFilter])

  const openCreate = () => {
    setEditing({ id: '', title: '', content: '', tags: [], createdAt: '', updatedAt: '' })
    setFormTitle('')
    setFormContent('')
    setFormTags('')
    setShowPreview(false)
  }

  const openEdit = (note: Note) => {
    setEditing(note)
    setFormTitle(note.title)
    setFormContent(note.content)
    setFormTags(note.tags.join(', '))
    setShowPreview(false)
  }

  const closeForm = () => setEditing(null)

  const save = async () => {
    if (!editing) return
    const tags = formTags.split(',').map(t => t.trim()).filter(Boolean)
    const now = nowISO()
    if (editing.id) {
      await db.notes.update(editing.id, { title: formTitle, content: formContent, tags, updatedAt: now })
    } else {
      await db.notes.add({ id: uid(), title: formTitle, content: formContent, tags, createdAt: now, updatedAt: now })
    }
    closeForm()
  }

  const confirmDelete = (id: string) => setDeleteId(id)

  const doDelete = async () => {
    if (!deleteId) return
    await db.notes.delete(deleteId)
    setDeleteId(null)
  }

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768

  return (
    <div className="space-y-4">
      <PageHeader title="Notas">
        <Button onClick={openCreate}>Nueva nota</Button>
      </PageHeader>

      <Card>
        <CardTitle action={
          allTags.length && (
            <Select value={tagFilter ?? ''} onChange={e => setTagFilter(e.target.value || null)} aria-label="Filtrar por etiqueta">
              <option value="">Todas</option>
              {allTags.map(t => <option key={t} value={t}>{t}</option>)}
            </Select>
          )
        }>
          Buscar y filtrar
        </CardTitle>
        <div className="flex flex-col sm:flex-row gap-3">
          <Field label="Buscar">
            <Input
              placeholder="Título o contenido..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              aria-label="Buscar en notas"
            />
          </Field>
        </div>
      </Card>

      {filteredNotes.length === 0 ? (
        <Card><Empty children={notes?.length ? 'Sin coincidencias' : 'No hay notas. Crea la primera.'} /></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredNotes.map(note => (
            <Card key={note.id} className="flex flex-col">
              <div className="flex-1 min-h-0">
                <h3 className="font-medium line-clamp-1">{note.title || 'Sin título'}</h3>
                <p className="mt-1 text-sm text-neutral-500 line-clamp-3 dark:text-neutral-400">{note.content}</p>
                {note.tags.length && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {note.tags.map(t => <Badge key={t} tone="neutral">{t}</Badge>)}
                  </div>
                )}
              </div>
              <div className="mt-3 flex items-center justify-end gap-2">
                <Button variant="ghost" onClick={() => openEdit(note)} aria-label="Editar">Editar</Button>
                <Button variant="danger" onClick={() => confirmDelete(note.id)} aria-label="Borrar">Borrar</Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!editing} onClose={closeForm} title={editing?.id ? 'Editar nota' : 'Nueva nota'}>
        <div className="space-y-4">
          <Field label="Título">
            <Input value={formTitle} onChange={e => setFormTitle(e.target.value)} placeholder="Título de la nota" />
          </Field>
          <Field label="Etiquetas (separadas por comas)">
            <Input value={formTags} onChange={e => setFormTags(e.target.value)} placeholder="trabajo, personal, ideas" />
          </Field>
          <Field label="Contenido (Markdown)">
            {isMobile ? (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Button variant={!showPreview ? 'primary' : 'ghost'} onClick={() => setShowPreview(false)}>Editor</Button>
                  <Button variant={showPreview ? 'primary' : 'ghost'} onClick={() => setShowPreview(true)}>Previsualización</Button>
                </div>
                {!showPreview ? (
                  <Textarea
                    value={formContent}
                    onChange={e => setFormContent(e.target.value)}
                    rows={12}
                    placeholder="Escribe en Markdown..."
                    aria-label="Contenido de la nota"
                  />
                ) : (
                  <div className="min-h-[200px] p-3 rounded-lg border border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-950 prose dark:prose-invert">
                    <Markdown>{formContent}</Markdown>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <Textarea
                  value={formContent}
                  onChange={e => setFormContent(e.target.value)}
                  rows={16}
                  placeholder="Escribe en Markdown..."
                  aria-label="Contenido de la nota"
                />
                <div className="min-h-[200px] p-3 rounded-lg border border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-950 prose dark:prose-invert">
                  <Markdown>{formContent}</Markdown>
                </div>
              </div>
            )}
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={closeForm}>Cancelar</Button>
            <Button onClick={save} disabled={!formTitle.trim()}>Guardar</Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title="Borrar nota">
        <p className="mb-4">¿Seguro que quieres borrar esta nota? No se puede deshacer.</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleteId(null)}>Cancelar</Button>
          <Button variant="danger" onClick={doDelete}>Borrar</Button>
        </div>
      </Modal>
    </div>
  )
}