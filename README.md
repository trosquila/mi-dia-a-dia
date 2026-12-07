# Mi día a día

PWA personal para el día a día de alguien que estudia y trabaja: tareas, horario, estudio, finanzas y notas en una sola app. **Local-first**: no hay backend, no hay cuenta, no hay telemetría. Todo vive en IndexedDB en tu dispositivo.

**Demo:** https://mi-dia-a-dia-five.vercel.app · **Código:** https://github.com/trosquila/mi-dia-a-dia

![Dashboard](docs/screenshots/dashboard.png)

| Tareas | Finanzas |
|---|---|
| ![Tareas](docs/screenshots/tareas.png) | ![Finanzas](docs/screenshots/finanzas.png) |

| Métricas | Estudio |
|---|---|
| ![Métricas](docs/screenshots/metricas.png) | ![Estudio](docs/screenshots/estudio.png) |

## Por qué así

- **Sin backend en la fase 1.** Los datos personales se quedan en el móvil/PC. Cero coste de infraestructura y cero superficie de ataque: no hay API propia que vulnerar, ni base de datos remota que filtrar.
- **Dexie sobre IndexedDB** en vez de `localStorage`: consultas indexadas, transacciones y `useLiveQuery` para que la UI se actualice sola al escribir.
- **Rendimiento en móvil de gama baja**: el dashboard no pide red (usa el último precio cacheado), no monta gráficos y Recharts solo se descarga al abrir `/metrics`.
- **PWA con service worker escrito a mano** (~50 líneas) en vez de un plugin: cache-first para los assets, network-first para las APIs de precios, y nada más.
- **Sin librería de fechas ni de estado pesada**: `Date` nativo, helpers propios de 40 líneas y Zustand solo para preferencias.

## Stack

| Pieza | Elección |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 |
| Lenguaje | TypeScript estricto |
| Estilos | Tailwind CSS 4 |
| Persistencia | Dexie 4 (IndexedDB) |
| Preferencias | Zustand 5 + `persist` (localStorage) |
| Gráficos | Recharts 3 (lazy, solo en `/metrics`) |
| Markdown | react-markdown |
| PWA | `manifest.ts` + `public/sw.js` propios |

## Empezar

```bash
npm install
npm run dev       # http://localhost:3000
npm run build     # build de producción
```

Requisitos: Node 20+.

## Estructura

```
app/
  page.tsx              Dashboard (5 tarjetas + accesos rápidos)
  tasks/page.tsx        Tareas con subtareas, prioridad, tags y filtros
  schedule/page.tsx     Horario semanal + importación .ics
  study/page.tsx        Cronómetro, Pomodoro y análisis de tiempo
  finance/page.tsx      Movimientos, cartera real y simulación paralela
  notes/page.tsx        Notas markdown con búsqueda
  metrics/page.tsx      Gráficos de productividad, estudio y balance
  settings/page.tsx     Tema, claves de API, backup JSON
  manifest.ts           Manifest de la PWA
components/
  ui.tsx                Card, Button, Modal, Input… (sin dependencias)
  nav.tsx               Barra inferior (móvil) / lateral (escritorio)
  charts.tsx            Recharts aislado para que no entre en el bundle inicial
lib/
  db.ts                 Esquema Dexie + interfaces de datos
  format.ts             Fechas, dinero y minutos en español
  prices.ts             Cotizaciones con cache de 15 min
  backup.ts             Exportar/importar todo en un JSON
```

## Claves de API (opcionales)

Se configuran en **Ajustes → Claves de API** y se guardan solo en tu navegador.

| Servicio | Para qué | Dónde |
|---|---|---|
| [Finnhub](https://finnhub.io) | Acciones, ETF y fondos (capa gratuita: 60 req/min) | Dashboard → API key |
| CoinGecko | Criptomonedas | No necesita clave |
| Google | Importar calendario | **No implementado**: la importación es por fichero `.ics` |

Los precios se guardan en IndexedDB con un TTL de 15 minutos. Si no hay red o falla la API, se usa el último precio conocido y, si no existe, el precio medio de compra.

## Desplegar en Vercel

```bash
npx vercel --prod
```

No hace falta ninguna variable de entorno: no hay backend. El proyecto ya está desplegado en https://mi-dia-a-dia-five.vercel.app.

## Roadmap

- [x] **Fase 1** — Base, modelo de datos, dashboard, tareas, notas
- [x] **Fase 2** — Horario semanal, importación `.ics`, recordatorios locales
- [x] **Fase 3** — Cronómetro/Pomodoro, análisis de estudio, métricas
- [x] **Fase 4** — Movimientos, cartera real y simulada, precios con cache
- [x] **Fase 5** — PWA instalable, backup JSON, tema oscuro, README, deploy
- [ ] **Siguiente** — OAuth real de Google Calendar (requiere proyecto en Google Cloud), push con la app cerrada, exportación a CSV

## Limitaciones conocidas

- **Notificaciones**: el resumen diario usa la API de notificaciones del navegador y solo funciona con la app abierta. Para avisos con la app cerrada hace falta push con backend.
- **Google Calendar**: no hay OAuth. Se importa exportando el calendario como `.ics` desde Google Calendar.
- **Divisas**: las cotizaciones llegan en USD; los movimientos se registran en EUR. No se convierte, se muestran etiquetados.
- **Borrado**: el botón «Borrar todo» de Ajustes vacía la base local sin vuelta atrás (pide confirmación).

## Licencia

MIT
