import Dexie, { type Table } from 'dexie'

export type TaskStatus = 'todo' | 'doing' | 'done'
export type Priority = 'low' | 'medium' | 'high'
export type BlockType = 'study' | 'gym' | 'class' | 'work' | 'other'
export type AssetType = 'stock' | 'crypto' | 'etf' | 'fund'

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
  }
}

export const db = new MyDayDB()

export const uid = () => crypto.randomUUID()
export const nowISO = () => new Date().toISOString()
