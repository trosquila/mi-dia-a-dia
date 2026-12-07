# API de datos reales para la simulación

## Veredicto por proveedor
| Proveedor | Qué da | Clave | Límite real medido | ¿Sirve? |
|---------|--------|-------|-------------------|--------|
| CoinGecko | Precio simple (simple/price) y serie histórica (market_chart) | Ninguna | 200 OK, headers sin rate-limit específicos (CF-Cache: HIT) | Sí |
| Stooq | CSV histórico para acciones | Ninguna | 200 con JS PoW challenge (no CSV directo) | Parcial (requiere PoW) |
| Finnhub | Candles y cotizaciones | API Key obligatoria | 401 sin clave válida | No (sin clave) |

## Llamadas reales de prueba
- CoinGecko simple/price (con id): `curl -s "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd"` → `{}` (no se pasa id) o `{"bitcoin":{"usd":47794}}` (con id)
- CoinGecko market_chart (30 días): `curl -s "https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days=30"` → `{"prices":[1794081600000,75734.99634787432],...}` (array de [timestamp, precio])
- Stooq: `curl -s "https://stooq.com/q/d/l/?s=aapl.us&i=d"` → HTML con JS PoW challenge (200 OK), requiere resolver PoW para obtener CSV
- Finnhub: `curl -s "https://finnhub.io/api/v1/stock/candle?symbol=AAPL&resolution=D&from=1700000000&to=1710000000"` → `{"error":"Please use an API key."}` (401)

## Diseño propuesto
```typescript
export interface PriceHistoryItem {
  t: string; // timestamp ISO string
  price: number;
}

export async function getHistory(symbol: string, assetType: 'crypto' | 'stock', days: number): Promise<PriceHistoryItem[]> {
  // 1. Normalizar símbolo
  const normalizedSymbol = assetType === 'crypto' ? symbol.toLowerCase() : symbol.toUpperCase();
  
  // 2. Consultar caché (Dexie/IndexedDB)
  const cached = await db.priceCache.get(normalizedSymbol);
  if (cached && new Date(cached.fetchedAt).getTime() + days * 24 * 60 * 60 * 1000 > Date.now()) {
    return cached.history;
  }
  
  // 3. Llamar a API según tipo de activo
  let history: PriceHistoryItem[] = [];
  
  if (assetType === 'crypto') {
    // CoinGecko
    const id = cryptoSymbolToId(normalizedSymbol); // BTC → 'bitcoin', ETH → 'ethereum', etc.
    const priceRes = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd`);
    if (priceRes.ok) {
      const priceData = await priceRes.json();
      // ... obtener precio actual para TTL
    }
    
    const historyRes = await fetch(`https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=${days}`);
    if (historyRes.ok) {
      const historyData = await historyRes.json();
      history = historyData.prices.map(([ts, price]) => ({
        t: new Date(ts).toISOString(),
        price: parseFloat(price)
      }));
    }
  } else if (assetType === 'stock') {
    // Stooq (CSV)
    const csvUrl = `https://stooq.com/q/d/l/?s=${normalizedSymbol}.us&i=d`;
    const csvRes = await fetch(csvUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (csvRes.ok) {
      const csvText = await csvRes.text();
      // Parsear CSV: saltarse primera línea (header), dividir por líneas, parsear fecha y precio
      const lines = csvText.split('\n').slice(1);
      for (const line of lines) {
        const [date, open, high, low, close, volume] = line.split(',');
        history.push({
          t: new Date(date).toISOString(),
          price: parseFloat(close)
        });
      }
    }
  }
  
  // 4. Guardar en caché
  await db.priceCache.put({
    symbol: normalizedSymbol,
    history,
    fetchedAt: new Date().toISOString(),
    ttl: days * 24 * 60 * 60 * 1000
  });
  
  return history;
}

function cryptoSymbolToId(symbol: string): string {
  const map: Record<string, string> = {
    'BTC': 'bitcoin',
    'ETH': 'ethereum',
    'SOL': 'solana',
    'ADA': 'cardano',
    'XRP': 'ripple',
    'DOGE': 'dogecoin',
    'DOT': 'polkadot',
    'AVAX': 'avalanche-2',
    'LINK': 'chainlink',
    'MATIC': 'matic-network',
    'LTC': 'litecoin',
    'BCH': 'bitcoin-cash',
    'XLM': 'stellar',
    'ATOM': 'cosmos',
    'UNI': 'uniswap',
    'NEAR': 'near',
    'APT': 'aptos',
    'ARB': 'arbitrum',
    'OP': 'optimism',
    'TON': 'the-open-network'
  };
  return map[symbol] || symbol.toLowerCase();
}
```

## Riesgos y alternativas
- CoinGecko: límite no publicado claramente, 30 días de histórico gratis (máximo según documentación)
- Stooq: requiere resolver PoW para acceso programático (JS challenge)
- Finnhub: requiere clave de API (no gratuita sin registro)
- Alternativa: Yahoo Finance (no oficial) - no recomendado por dependencia de endpoints internos