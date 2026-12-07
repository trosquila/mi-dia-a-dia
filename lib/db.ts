import Dexie, { type Table } from 'dexie'

export type TaskStatus = 'todo' | 'doing' | 'done'
export type Priority = 'low' | 'medium' | 'high'
export type BlockType = 'study' | 'gym' | 'class' | 'work' | 'other'
export type AssetType = 'stock' | 'crypto' | 'etf' | 'fund'

export interface PricePoint {
  id: string
  symbol: string
  assetType: AssetType
  date: string // ISO
  price: number
}

export interface SubTask {
  id: string
  title: string
  done: boolean
}

export interface Task {
  id: string
  title: string
  notes?: string
  status: TaskStatus
  priority: Priority
  dueDate?: string
  subtasks: SubTask[]
  tags: string[]
  createdAt: string
  updatedAt: string
}

export interface TimeBlock {
  id: string
  title: string
  start: string
  end: string
  type: BlockType
  recurring?: 'daily' | 'weekly' | null
  source: 'manual' | 'google-calendar'
}

export interface StudySession {
  id: string
  subject: string
  start: string
  end: string
  durationMin: number
  method: 'pomodoro' | 'manual'
  notes?: string
}

export interface Note {
  id: string
  title: string
  content: string
  tags: string[]
  createdAt: string
  updatedAt: string
}

export interface Transaction {
  id: string
  type: 'income' | 'expense'
  amount: number
  currency: string
  category: string
  date: string
  note?: string
}

export interface Holding {
  id: string
  symbol: string
  assetType: AssetType
  quantity: number
  avgBuyPrice: number
}

export interface SimulatedHolding {
  id: string
  symbol: string
  quantity: number
  initialPrice: number
  startedAt: string
}

export interface PriceCache {
  symbol: string
  price: number
  fetchedAt: string
}

class MyDayDB extends Dexie {
  tasks!: Table<Task, string>
  timeBlocks!: Table<TimeBlock, string>
  studySessions!: Table<StudySession, string>
  notes!: Table<Note, string>
  transactions!: Table<Transaction, string>
  holdings!: Table<Holding, string>
  simulatedHoldings!: Table<SimulatedHolding, string>
  priceCache!: Table<PriceCache, string>
  priceHistory!: Table<PricePoint, string>

  constructor() {
    super('mi-dia-a-dia')
    this.version(1).stores({
      tasks: 'id, status, priority, dueDate, createdAt',
      timeBlocks: 'id, start, type',
      studySessions: 'id, subject, start',
      notes: 'id, createdAt',
      transactions: 'id, date, type, category',
      holdings: 'id, symbol',
      simulatedHoldings: 'id, symbol',
      priceCache: 'symbol, fetchedAt',
    })

    this.version(2).stores({
      tasks: 'id, status, priority, dueDate, createdAt',
      timeBlocks: 'id, start, type',
      studySessions: 'id, subject, start',
      notes: 'id, createdAt',
      transactions: 'id, date, type, category',
      holdings: 'id, symbol',
      simulatedHoldings: 'id, symbol',
      priceCache: 'symbol, fetchedAt',
      priceHistory: 'id, symbol, [symbol+date]',
    })
  }
}

export const db = new MyDayDB()

// Una migración de esquema con otra pestaña abierta deja las escrituras esperando para siempre.
// Sin este aviso la UI se queda en «Guardando…» y el usuario no sabe por qué.
let avisoBloqueoMostrado = false
db.on('blocked', () => {
  console.error('Dexie bloqueado: hay otra pestaña con la app abierta y la migración no puede aplicarse.')
  if (!avisoBloqueoMostrado && typeof window !== 'undefined') {
    avisoBloqueoMostrado = true
    window.alert('Cierra las demás pestañas de Mi día a día para poder guardar: la app está actualizando sus datos.')
  }
})

export const uid = () => crypto.randomUUID()
export const nowISO = () => new Date().toISOString()
