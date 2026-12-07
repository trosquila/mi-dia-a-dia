# Convenciones del proyecto — Mi día a día

PWA de gestión personal. Local-first: **no hay backend**, todos los datos viven en IndexedDB (Dexie).

## Stack (versiones reales instaladas)

- Next.js **16.5** (App Router) + React **19.3** + TypeScript estricto
- Tailwind CSS **4** (`@import "tailwindcss"` en `app/globals.css`; `dark:` es por clase `.dark`, no por `prefers-color-scheme`)
- Dexie 4 + `useLiveQuery` (`dexie-react-hooks`) para leer IndexedDB
- Zustand 5 (solo preferencias: `store/settings.ts`)
- Recharts 3 y `react-markdown` (cargados con `dynamic(() => import(...), { ssr: false })`)

## Comandos

```bash
npm run dev      # http://localhost:3000
npm run build    # aceptación: debe terminar sin errores
npx tsc --noEmit # comprobación de tipos sola
```

## Estructura

```
app/                 rutas (todas 'use client': no hay server data)
  page.tsx           / dashboard
  tasks|schedule|study|finance|notes|metrics|settings/page.tsx
components/ui.tsx    Card, CardTitle, Button, Badge, Empty, Field, Input, Select, Textarea, Modal, PageHeader
components/nav.tsx   navegación (no tocar)
lib/db.ts            interfaces + instancia Dexie `db` + `uid()` + `nowISO()`
lib/format.ts        fmtMoney, fmtDate, fmtTime, fmtMinutes, dayKey, isToday, startOfDay, startOfWeek, lastNDays
lib/prices.ts        getPrice(symbol, assetType, finnhubKey) con cache de 15 min (USD)
lib/backup.ts        exportBackup(), importBackup(json)
store/settings.ts    useSettings() → { finnhubKey, googleKey, theme, notify, notifyTime, set }
```

## Convenciones

- **No añadas dependencias.** Las instaladas son las del stack y ya cubren todo.
- Todo en español: textos, nombres de campos de UI, comentarios.
- Comentarios solo para el *porqué* que el código no dice, una línea.
- `'use client'` arriba de cada página. Nada de `getServerSideProps`, `generateStaticParams`, server actions ni `next/headers`.
- Componentes: usa los de `components/ui.tsx` con las props que ya exponen; si falta uno, hazlo local a tu página, no lo metas en `components/ui.tsx`.
- Tailwind: clases neutras (`bg-white`, `dark:bg-neutral-900`, `border-neutral-200`), nunca colores hardcodeados en hex.
- Accesibilidad: `aria-label` en botones con solo icono, contraste AA, `<label>` en todos los inputs.
- Rendimiento en móvil lento: nada de gráficos en el dashboard, `useMemo` en agregaciones, listas sin animaciones.

## Prohibiciones

- No toques `components/nav.tsx`, `components/ui.tsx`, `lib/db.ts`, `lib/format.ts`, `lib/prices.ts`, `lib/backup.ts`, `store/settings.ts`, `app/layout.tsx`, `app/globals.css`: los cambios van por el padre.
- No commitees, no hagas `git add`, no cambies `package.json`.
- No crees rutas nuevas fuera de las que existen.
- No borres datos del usuario: `db.*.delete()` solo desde una acción explícita con confirmación.

## Commits (los hace el padre)

Conventional Commits en español: `feat:`, `fix:`, `refactor:`, `chore:`.
