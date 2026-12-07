# Base de datos de Mi día a día

Esquema Postgres 16 que refleja lo que la app guarda hoy en IndexedDB (Dexie v2, 9 almacenes).
Local-first no cambia: esto es el destino para cuando haya varios dispositivos o un respaldo.

## Ficheros

| Fichero | Qué es |
|---|---|
| `schema.sql` | El DDL. Es la entrega. |
| `verify.sql` | Especificación congelada: datos reales, 9 comprobaciones, incluidas 4 de rechazo. |
| `check.sh` | Aplica el esquema en un Postgres de pruebas y ejecuta la verificación. |
| `SPEC.md` | El contrato que `schema.sql` debe cumplir. |

## Decisiones

**`numeric`, nunca `float`.** El dinero en la app ya pasa por `numeric(12,2)`; en Postgres un
`double` para saldos obliga a redondear a mano y acaba en céntimos perdidos. Precios y cantidades
van a `numeric(18,8)` porque cripto necesita 8 decimales (0,00000001 BTC).

**`text` + `CHECK` en vez de `ENUM`.** Un ENUM de Postgres no se puede extender dentro de una
transacción y obliga a un `ALTER TYPE` para cada valor nuevo. Con `CHECK` se cambia la restricción.

**Claves primarias de entidad en `uuid`.** La app ya genera `crypto.randomUUID()`. Mantener el
mismo id en cliente y servidor hace la sincronización idempotente sin una tabla de correspondencias.

**`price_point` con PK compuesta `(symbol, observed_on)`.** El id sintético que usa Dexie no aporta
nada: dos precios del mismo activo el mismo día son un error, y la PK compuesta lo impide sin
escribir código. `price_cache` sí lleva `symbol` como PK porque es un valor único por activo.

**Arrays como tablas puente donde hay datos** (`task_subtask`, con `done` y `position`) y como
tabla de dos columnas donde solo son etiquetas (`task_tag`, `note_tag`). Un `text[]` bastaría para
las etiquetas, pero entonces filtrar por etiqueta deja de usar un índice.

**`timestamptz` para instantes y `date` para días de calendario.** Una transacción ocurre «el 7 de
diciembre», no a las 00:00 UTC. Guardar una fecha como timestamp arrastra el error de zona horaria
que ya costó un bug en `app/finance/page.tsx`.

**Cascadas.** Borrar una tarea borra sus subtareas y sus etiquetas: no tienen vida propia.
Los precios y las transacciones no dependen de nada, así que no hay cascadas ahí.

## Fuera de alcance, a propósito

Triggers, vistas materializadas, roles y permisos, sincronización y borrado lógico. Añadir
`deleted_at` sin escribir el sincronizador es media solución que confunde: cuando se decida el
modelo (push/pull o CRDT), entra con su diseño.
