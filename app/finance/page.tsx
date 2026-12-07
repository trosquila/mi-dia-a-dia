'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, nowISO, uid, type AssetType, type Holding, type Transaction } from '@/lib/db'
import { getPrice, getHistory } from '@/lib/prices'
import { Button, Card, CardTitle, Empty, Field, Input, Modal, PageHeader, Select } from '@/components/ui'
import { fmtDate, fmtMoney, startOfMonth } from '@/lib/format'
import { useSettings } from '@/store/settings'

const SimulationChart = dynamic(() => import('@/components/charts').then((m) => m.SimulationChart), {
  ssr: false,
  loading: () => <p className="py-6 text-center text-sm text-neutral-400">Cargando gráfico…</p>,
})

const CATEGORIES = ['Alimentación', 'Transporte', 'Vivienda', 'Estudios', 'Ocio', 'Salud', 'Suscripciones', 'Nómina', 'Otros']

type Tab = 'movimientos' | 'cartera'

export default function FinancePage() {
  const [tab, setTab] = useState<Tab>('movimientos')
  const finnhubKey = useSettings((s) => s.finnhubKey)

  const txs = useLiveQuery(() => db.transactions.orderBy('date').reverse().toArray(), [])
  const holdings = useLiveQuery(() => db.holdings.toArray(), [])
  const sims = useLiveQuery(() => db.simulatedHoldings.toArray(), [])
  const cache = useLiveQuery(() => db.priceCache.toArray(), [])

  const [txOpen, setTxOpen] = useState(false)
  const [holdOpen, setHoldOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [note, setNote] = useState('')
  const [historial, setHistorial] = useState<{ date: string; real: number; sim: number }[]>([])
  const [cargandoHist, setCargandoHist] = useState(false)

  // --- movimientos ---
  const month = startOfMonth()
  const monthTxs = (txs ?? []).filter((t) => new Date(t.date) >= month)
  const income = monthTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const expense = monthTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const byCategory = Object.entries(
    monthTxs
      .filter((t) => t.type === 'expense')
      .reduce<Record<string, number>>((acc, t) => ({ ...acc, [t.category]: (acc[t.category] ?? 0) + t.amount }), {})
  ).sort((a, b) => b[1] - a[1])

  const saveTx = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const amount = Number(f.get('amount'))
    if (!Number.isFinite(amount) || amount <= 0) return
    // 'YYYY-MM-DD' a medianoche LOCAL: new Date('2026-12-07') sería UTC y en España cae en el día anterior.
    const rawDate = String(f.get('date') || '') || new Date().toISOString().slice(0, 10)
    await db.transactions.add({
      id: uid(),
      type: f.get('type') === 'income' ? 'income' : 'expense',
      amount,
      currency: 'EUR',
      category: String(f.get('category') || 'Otros'),
      date: new Date(`${rawDate}T00:00:00`).toISOString(),
      note: String(f.get('note') || '') || undefined,
    })
    setTxOpen(false)
  }

  // --- cartera ---
  const price = (symbol: string) => cache?.find((c) => c.symbol === symbol.toUpperCase())?.price

  const saveHolding = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (guardando) return // doble clic = dos posiciones idénticas
    const f = new FormData(e.currentTarget)
    const symbol = String(f.get('symbol') || '').trim().toUpperCase()
    const quantity = Number(f.get('quantity'))
    const avgBuyPrice = Number(f.get('avgBuyPrice'))
    if (!symbol || !Number.isFinite(quantity) || quantity <= 0) return
    const assetType = String(f.get('assetType') || 'stock') as AssetType

    setGuardando(true)
    try {
      await db.holdings.add({ id: uid(), symbol, assetType, quantity, avgBuyPrice: avgBuyPrice || 0 })

      // simulación paralela desde el mismo momento si el usuario la pide
      if (f.get('alsoSimulate')) {
        const initial = price(symbol) ?? avgBuyPrice
        if (initial > 0) {
          await db.simulatedHoldings.add({
            id: uid(),
            symbol,
            quantity,
            initialPrice: initial,
            startedAt: nowISO(),
          })
        }
      }
      setHoldOpen(false)
    } catch {
      setNote('No se pudo guardar la posición. Revisa que el símbolo no exista ya.')
    } finally {
      setGuardando(false)
    }
  }

  const refreshPrices = async () => {
    setBusy(true)
    setNote('')
    try {
      const symbols = new Map<string, AssetType>()
      for (const h of holdings ?? []) symbols.set(h.symbol.toUpperCase(), h.assetType)
      for (const s of sims ?? []) {
        const key = s.symbol.toUpperCase()
        if (!symbols.has(key)) symbols.set(key, holdings?.find((h) => h.symbol.toUpperCase() === key)?.assetType ?? 'crypto')
      }
      let ok = 0
      for (const [symbol, assetType] of symbols) {
        const p = await getPrice(symbol, assetType, finnhubKey)
        if (p != null) ok++
      }
      setNote(`${ok}/${symbols.size} precios actualizados${finnhubKey ? '' : ' · sin clave Finnhub solo se actualizan criptos'}`)
    } catch {
      setNote('No se pudieron actualizar los precios; se muestran los últimos guardados.')
    } finally {
      setBusy(false)
    }
  }

  const realRows = (holdings ?? []).map((h: Holding) => {
    const p = price(h.symbol)
    const value = h.quantity * (p ?? h.avgBuyPrice)
    const cost = h.quantity * h.avgBuyPrice
    return { ...h, price: p, value, pct: cost ? ((value - cost) / cost) * 100 : 0 }
  })

  const simRows = (sims ?? []).map((s) => {
    const p = price(s.symbol)
    const value = s.quantity * (p ?? s.initialPrice)
    const cost = s.quantity * s.initialPrice
    return { ...s, price: p, value, pct: cost ? ((value - cost) / cost) * 100 : 0 }
  })

  const realTotal = realRows.reduce((s, r) => s + r.value, 0)
  const simTotal = simRows.reduce((s, r) => s + r.value, 0)

  const cargarHistorial = async () => {
    const sim = simRows[0]
    if (!sim) {
      setHistorial([])
      return
    }
    setCargandoHist(true)
    try {
      const assetType = (holdings ?? []).find((h) => h.symbol.toUpperCase() === sim.symbol.toUpperCase())?.assetType ?? 'crypto'
      const puntos = await getHistory(sim.symbol, assetType, 30)
      const filas = puntos.map((punto) => ({
        date: punto.date.slice(0, 10),
        real: Math.round(sim.quantity * sim.initialPrice * 100) / 100,
        sim: Math.round(sim.quantity * punto.price * 100) / 100,
      }))
      setHistorial(filas)
    } finally {
      setCargandoHist(false)
    }
  }

  return (
    <div className="space-y-3">
      <PageHeader title="Finanzas">
        <div className="flex rounded-lg border border-neutral-200 p-0.5 dark:border-neutral-700">
          {(['movimientos', 'cartera'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1 text-xs capitalize ${
                tab === t ? 'bg-blue-600 text-white' : 'text-neutral-600 dark:text-neutral-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </PageHeader>

      {tab === 'movimientos' ? (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Card className="!p-3">
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Ingresos</p>
              <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">{fmtMoney(income)}</p>
            </Card>
            <Card className="!p-3">
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Gastos</p>
              <p className="text-sm font-semibold text-red-600 dark:text-red-400">{fmtMoney(expense)}</p>
            </Card>
            <Card className="!p-3">
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Balance</p>
              <p className="text-sm font-semibold">{fmtMoney(income - expense)}</p>
            </Card>
          </div>

          <Card>
            <CardTitle action={<Button onClick={() => setTxOpen(true)}>+ Añadir</Button>}>Este mes por categoría</CardTitle>
            {byCategory.length === 0 ? (
              <Empty>Sin gastos este mes.</Empty>
            ) : (
              <ul className="space-y-1 text-sm">
                {byCategory.map(([cat, amount]) => (
                  <li key={cat} className="flex justify-between gap-2">
                    <span className="truncate">{cat}</span>
                    <span className="shrink-0 tabular-nums">{fmtMoney(amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardTitle>Movimientos</CardTitle>
            {!txs ? (
              <p className="text-sm text-neutral-400">Cargando…</p>
            ) : txs.length === 0 ? (
              <Empty>Todavía no hay movimientos.</Empty>
            ) : (
              <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {txs.slice(0, 30).map((t: Transaction) => (
                  <li key={t.id} className="flex items-center gap-2 py-2 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{t.category}</p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        {fmtDate(t.date)}
                        {t.note ? ` · ${t.note}` : ''}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 tabular-nums ${
                        t.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : ''
                      }`}
                    >
                      {t.type === 'income' ? '+' : '−'}
                      {fmtMoney(t.amount)}
                    </span>
                    <button
                      onClick={() => confirm('¿Borrar movimiento?') && db.transactions.delete(t.id)}
                      aria-label={`Borrar ${t.category}`}
                      className="shrink-0 px-1 text-neutral-400 hover:text-red-600"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      ) : (
        <>
          <Card>
            <CardTitle
              action={
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={refreshPrices} disabled={busy}>
                    {busy ? 'Actualizando…' : 'Actualizar precios'}
                  </Button>
                  <Button onClick={() => setHoldOpen(true)}>+ Posición</Button>
                </div>
              }
            >
              Cartera real · {fmtMoney(realTotal)}
            </CardTitle>
            {note && <p className="mb-2 text-xs text-blue-600 dark:text-blue-400">{note}</p>}
            {realRows.length === 0 ? (
              <Empty>Sin posiciones. Añade un símbolo (AAPL, BTC…).</Empty>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-neutral-500 dark:text-neutral-400">
                  <tr>
                    <th className="py-1">Símbolo</th>
                    <th className="text-right">Cant.</th>
                    <th className="text-right">Precio</th>
                    <th className="text-right">Valor</th>
                    <th className="text-right">%</th>
                  </tr>
                </thead>
                <tbody>
                  {realRows.map((r) => (
                    <tr key={r.id} className="border-t border-neutral-100 dark:border-neutral-800">
                      <td className="py-1.5">{r.symbol}</td>
                      <td className="text-right tabular-nums">{r.quantity}</td>
                      <td className="text-right tabular-nums">{r.price ? r.price.toFixed(2) : '—'}</td>
                      <td className="text-right tabular-nums">{r.value.toFixed(2)}</td>
                      <td
                        className={`text-right tabular-nums ${
                          r.pct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {r.pct >= 0 ? '+' : ''}
                        {r.pct.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="mt-2 text-[11px] text-neutral-500 dark:text-neutral-400">
              Precios en USD · cache de 15 min · cripto vía CoinGecko, acciones vía Finnhub (clave en Ajustes)
            </p>
          </Card>

          <Card>
            <CardTitle>Simulación · {fmtMoney(simTotal)}</CardTitle>
            {simRows.length === 0 ? (
              <Empty>Sin simulaciones. Marca «simular» al añadir una posición.</Empty>
            ) : (
              <ul className="space-y-2 text-sm">
                {simRows.map((s) => (
                  <li key={s.id} className="flex items-center gap-2">
                    <span className="w-16 shrink-0">{s.symbol}</span>
                    <span className="flex-1 text-xs text-neutral-500 dark:text-neutral-400">
                      desde {s.initialPrice.toFixed(2)} → {s.price ? s.price.toFixed(2) : '—'}
                    </span>
                    <span
                      className={`tabular-nums ${
                        s.pct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {s.pct >= 0 ? '+' : ''}
                      {s.pct.toFixed(1)}%
                    </span>
                    <button
                      onClick={() => confirm('¿Borrar simulación?') && db.simulatedHoldings.delete(s.id)}
                      aria-label={`Borrar simulación ${s.symbol}`}
                      className="px-1 text-neutral-400 hover:text-red-600"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardTitle>Real vs simulado</CardTitle>
            <ul className="space-y-1 text-sm">
              {[...new Set([...realRows, ...simRows].map((r) => r.symbol))].map((symbol) => {
                const real = realRows.find((r) => r.symbol === symbol)
                const sim = simRows.find((s) => s.symbol === symbol)
                return (
                  <li key={symbol} className="flex justify-between gap-2">
                    <span>{symbol}</span>
                    <span className="tabular-nums text-neutral-500 dark:text-neutral-400">
                      real {real ? `${real.pct.toFixed(1)}%` : '—'} · sim {sim ? `${sim.pct.toFixed(1)}%` : '—'}
                    </span>
                  </li>
                )
              })}
            </ul>
          </Card>

          <Card>
            <CardTitle
              action={
                <Button variant="ghost" onClick={cargarHistorial} disabled={cargandoHist || simRows.length === 0}>
                  {cargandoHist ? 'Cargando…' : 'Ver histórico'}
                </Button>
              }
            >
              Evolución real vs simulado · 30 días
            </CardTitle>
            {simRows.length === 0 ? (
              <Empty>Sin simulaciones todavía.</Empty>
            ) : (
              <SimulationChart data={historial} />
            )}
            <p className="mt-2 text-[11px] text-neutral-500 dark:text-neutral-400">
              Línea gris: coste de compra. Línea azul: valor con el precio de cada día. Cripto con histórico real de CoinGecko; acciones, con lo que la app va registrando.
            </p>
          </Card>

          {(holdings ?? []).length > 0 && (
            <Card>
              <CardTitle>Posiciones</CardTitle>
              <ul className="space-y-1 text-sm">
                {(holdings ?? []).map((h) => (
                  <li key={h.id} className="flex items-center gap-2">
                    <span className="flex-1">
                      {h.symbol} <span className="text-xs text-neutral-500">{h.assetType}</span>
                    </span>
                    <button
                      onClick={() => confirm(`¿Borrar ${h.symbol}?`) && db.holdings.delete(h.id)}
                      aria-label={`Borrar ${h.symbol}`}
                      className="px-1 text-neutral-400 hover:text-red-600"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}

      <Modal open={txOpen} onClose={() => setTxOpen(false)} title="Nuevo movimiento">
        <form onSubmit={saveTx} className="space-y-3">
          <Field label="Tipo">
            <Select name="type" defaultValue="expense">
              <option value="expense">Gasto</option>
              <option value="income">Ingreso</option>
            </Select>
          </Field>
          <Field label="Importe (€)">
            <Input name="amount" type="number" step="0.01" min="0.01" required autoFocus />
          </Field>
          <Field label="Categoría">
            <Select name="category" defaultValue="Alimentación">
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Fecha">
            <Input name="date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
          </Field>
          <Field label="Nota (opcional)">
            <Input name="note" maxLength={80} />
          </Field>
          <Button type="submit" className="w-full">
            Guardar
          </Button>
        </form>
      </Modal>

      <Modal open={holdOpen} onClose={() => setHoldOpen(false)} title="Nueva posición">
        <form onSubmit={saveHolding} className="space-y-3">
          <Field label="Símbolo">
            <Input name="symbol" placeholder="AAPL o BTC" required autoFocus className="uppercase" />
          </Field>
          <Field label="Tipo de activo">
            <Select name="assetType" defaultValue="stock">
              <option value="stock">Acción</option>
              <option value="etf">ETF</option>
              <option value="fund">Fondo</option>
              <option value="crypto">Cripto</option>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Cantidad">
              <Input name="quantity" type="number" step="any" min="0" required />
            </Field>
            <Field label="Precio medio">
              <Input name="avgBuyPrice" type="number" step="any" min="0" required />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="alsoSimulate" defaultChecked className="h-4 w-4 accent-blue-600" />
            Crear simulación con el precio actual
          </label>
          <Button type="submit" className="w-full" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar'}
          </Button>
        </form>
      </Modal>
    </div>
  )
}
