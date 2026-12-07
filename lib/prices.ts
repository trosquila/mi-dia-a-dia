import { db, type AssetType, type PricePoint } from './db'

/** Precios en USD: Finnhub cotiza en USD y CoinGecko se pide en usd para que la cartera no mezcle divisas. */
const TTL_MS = 15 * 60 * 1000

// shortcut: solo las 20 cryptos más comunes; para el resto se prueba con el símbolo en minúsculas.
const COINGECKO_IDS: Record<string, string> = {
  BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana', ADA: 'cardano', XRP: 'ripple',
  DOGE: 'dogecoin', DOT: 'polkadot', AVAX: 'avalanche-2', LINK: 'chainlink', MATIC: 'matic-network',
  LTC: 'litecoin', BCH: 'bitcoin-cash', XLM: 'stellar', ATOM: 'cosmos', UNI: 'uniswap',
  NEAR: 'near', APT: 'aptos', ARB: 'arbitrum', OP: 'optimism', TON: 'the-open-network',
}

async function fetchPrice(symbol: string, assetType: AssetType, finnhubKey: string): Promise<number | null> {
  const s = symbol.trim().toUpperCase()
  if (assetType === 'crypto') {
    const id = COINGECKO_IDS[s] ?? s.toLowerCase()
    const r = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd`, { signal: AbortSignal.timeout(8000) })
    if (!r.ok) return null
    const data = (await r.json()) as Record<string, { usd?: number }>
    return data[id]?.usd ?? null
  }
  if (!finnhubKey) return null
  const r = await fetch(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(s)}&token=${encodeURIComponent(finnhubKey)}`, { signal: AbortSignal.timeout(8000) })
  if (!r.ok) return null
  const data = (await r.json()) as { c?: number }
  return data.c && data.c > 0 ? data.c : null
}

/** Precio con cache de 15 min. Devuelve null si no hay red, no hay key o el símbolo no existe. */
export async function getPrice(symbol: string, assetType: AssetType, finnhubKey: string): Promise<number | null> {
  const key = symbol.trim().toUpperCase()
  const cached = await db.priceCache.get(key)
  if (cached && Date.now() - new Date(cached.fetchedAt).getTime() < TTL_MS) return cached.price

  try {
    const price = await fetchPrice(key, assetType, finnhubKey)
    if (price == null) return cached?.price ?? null
    await db.priceCache.put({ symbol: key, price, fetchedAt: new Date().toISOString() })
    // Las acciones no tienen histórico externo gratis: cada consulta deja un punto del día y así se construye su serie.
    const now = new Date().toISOString()
    await db.priceHistory.bulkPut([{ id: `${key}-${now.slice(0, 10)}`, symbol: key, assetType, date: now, price }])
    return price
  } catch {
    return cached?.price ?? null // offline: se usa el último precio conocido
  }
}

/** Serie histórica. Cripto desde CoinGecko; el resto (stock/etf/fund) sin API gratuita: solo lo acumulado en IndexedDB. Nunca lanza. */
export async function getHistory(symbol: string, assetType: AssetType, days = 30): Promise<PricePoint[]> {
  const key = symbol.trim().toUpperCase()
  if (assetType === 'crypto') {
    try {
      const id = COINGECKO_IDS[key] ?? key.toLowerCase()
      const r = await fetch(
        `https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=${days}`,
        { signal: AbortSignal.timeout(8000) },
      )
      if (r.ok) {
        const data = (await r.json()) as { prices: [number, number][] }
        const points: PricePoint[] = data.prices.map(([ts, price]) => {
          const date = new Date(ts).toISOString()
          return { id: `${key}-${date.slice(0, 10)}`, symbol: key, assetType, date, price }
        })
        await db.priceHistory.bulkPut(points) // el índice [symbol+date] + id por día evitan duplicados del mismo día
        return points.sort((a, b) => a.date.localeCompare(b.date))
      }
    } catch {
      // red caída: se devuelve lo cacheado abajo
    }
  }
  return db.priceHistory.where('symbol').equals(key).sortBy('date')
}
