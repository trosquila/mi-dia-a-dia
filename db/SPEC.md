# Contrato del esquema (Postgres 16)

El fichero `db/schema.sql` debe crear EXACTAMENTE estas tablas y columnas, con estos nombres.
`db/verify.sql` es la especificación congelada: inserta datos reales, comprueba agregados y
verifica que las restricciones rechazan lo que deben rechazar. No se toca.

## Tipos

- `uuid` para claves primarias de entidades (la app ya genera UUID v4).
- `numeric(12,2)` para dinero; `numeric(18,8)` para cantidades y precios (cripto).
- `date` para fechas de calendario; `timestamptz` para instantes.
- `text` con `CHECK` para enums. Sin tipos ENUM nativos: migrar un ENUM es un infierno.

## Tablas

### task
| columna | tipo | restricción |
|---|---|---|
| id | uuid | PK |
| title | text | not null |
| notes | text | null |
| status | text | not null default 'todo', check in ('todo','doing','done') |
| priority | text | not null default 'medium', check in ('low','medium','high') |
| due_date | date | null |
| created_at | timestamptz | not null default now() |
| updated_at | timestamptz | not null default now() |

### task_subtask
| columna | tipo | restricción |
|---|---|---|
| id | uuid | PK |
| task_id | uuid | not null, references task(id) on delete cascade |
| title | text | not null |
| done | boolean | not null default false |
| position | int | not null default 0 |

### task_tag
`task_id uuid` + `tag text`, PK compuesta, `on delete cascade` con task.

### time_block
id PK · title not null · starts_at timestamptz not null · ends_at timestamptz not null ·
type text check in ('study','gym','class','work','other') · recurring text null check in ('daily','weekly') ·
source text not null default 'manual' check in ('manual','google-calendar') · `check (ends_at > starts_at)`.

### study_session
id PK · subject not null · starts_at/ends_at timestamptz · duration_min int not null check (> 0) ·
method text check in ('pomodoro','manual') · notes text null · `check (ends_at > starts_at)`.

### note
id PK · title not null · content text not null default '' · created_at, updated_at timestamptz not null default now().

### note_tag
`note_id uuid` + `tag text`, PK compuesta, cascade con note.

### transaction
id PK · kind text not null check in ('income','expense') · amount numeric(12,2) not null check (amount > 0) ·
currency char(3) not null default 'EUR' · category text not null · occurred_on date not null · note text null.

### holding
id PK · symbol text not null · asset_type text not null check in ('stock','crypto','etf','fund') ·
quantity numeric(18,8) not null check (quantity >= 0) · avg_buy_price numeric(18,8) not null check (avg_buy_price >= 0).

### simulated_holding
id PK · symbol text not null · quantity numeric(18,8) not null check (> 0) ·
initial_price numeric(18,8) not null check (> 0) · started_at timestamptz not null default now().

### price_point
`symbol text` + `observed_on date`, **PK compuesta (symbol, observed_on)** ·
asset_type text not null · price numeric(18,8) not null check (price > 0).

### price_cache
`symbol text` PK · price numeric(18,8) not null check (price > 0) · fetched_at timestamptz not null default now().

## Índices que exige el test

Se crean con el nombre por defecto de Postgres (`create index on <tabla> (<columna>)`):

- `task_due_date_idx`, `task_status_idx`
- `transaction_occurred_on_idx`, `transaction_category_idx`
- `study_session_starts_at_idx`
- `time_block_starts_at_idx`

## Fuera de alcance (no lo escribas)

Sin triggers, sin vistas, sin usuarios/roles, sin tablas de sincronización ni de borrado lógico.
El esquema es el mínimo que soporta los datos que la app ya guarda hoy.
