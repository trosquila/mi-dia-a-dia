import { db } from './db'

const TABLES = [
  'tasks',
  'timeBlocks',
  'studySessions',
  'notes',
  'transactions',
  'holdings',
  'simulatedHoldings',
  'priceCache',
] as const

type Backup = { app: string; version: 1; exportedAt: string; data: Record<string, unknown[]> }

export async function exportBackup(): Promise<string> {
  const data: Record<string, unknown[]> = {}
  for (const t of TABLES) data[t] = await db.table(t).toArray()
  const payload: Backup = { app: 'mi-dia-a-dia', version: 1, exportedAt: new Date().toISOString(), data }
  return JSON.stringify(payload, null, 2)
}

/** Reemplaza el contenido de las tablas presentes en el backup. Lanza si el JSON no tiene la forma esperada. */
export async function importBackup(json: string): Promise<number> {
  const parsed = JSON.parse(json) as Partial<Backup>
  if (parsed.app !== 'mi-dia-a-dia' || !parsed.data) throw new Error('El archivo no es un backup de Mi día a día')

  let restored = 0
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      const rows = parsed.data?.[t]
      if (!Array.isArray(rows)) continue
      await db.table(t).clear()
      await db.table(t).bulkPut(rows)
      restored += rows.length
    }
  })
  return restored
}
