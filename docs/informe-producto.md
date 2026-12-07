# Informe de producto

## Estado actual (máx 10 líneas)

La app tiene siete pantallas: dashboard, tareas, semana, estudio, finanzas, notas y ajustes, todas sobre IndexedDB.
Tareas admite subtareas, prioridad, etiquetas, fecha límite, filtros y búsqueda de texto, pero no repetición ni orden por fecha.
La semana pinta bloques por día con tipo, hora y un campo «repetir» que se guarda pero no se expande; importa `.ics` como eventos sueltos.
Estudio tiene cronómetro libre, Pomodoro de 25 min, registro manual, racha y tiempo por materia.
Finanzas separa movimientos (ingreso/gasto, categoría fija, nota) de una cartera con precios en USD cacheados 15 min y una simulación paralela.
Métricas muestra 14 días fijos de tareas, estudio y saldo, más el tiempo por materia.
Ajustes guarda tema, dos claves de API, backup JSON manual y «borrar todo».
No hay cuenta, ni red salvo las APIs de precios, ni sincronización entre dispositivos.

## Huecos frente a la especificación original

| # | Qué falta | Por qué importa en uso diario |
|---|---|---|
| 1 | **Recordatorios locales**: el interruptor «Avisarme con un resumen diario» y la hora existen en Ajustes, pero no hay ninguna llamada a `Notification` en el código. El README lo da por hecho en la Fase 2. | El usuario no recibe ningún aviso: la app solo existe si se acuerda de abrirla. Es la diferencia entre una PWA y una libreta. |
| 2 | **Horario recurrente**: `TimeBlock.recurring` se guarda y se muestra como etiqueta, pero la semana agrupa por `dayKey(start)`. Un bloque «Diario» aparece solo el día en que se creó. | El horario de clases/trabajo hay que recrearlo cada semana; la pantalla Semana queda inservible como planificación real. |
| 3 | **«Hoy» honesto en el dashboard**: solo lista tareas con `dueDate` de hoy. Las vencidas y las tareas sin fecha no aparecen nunca. | Lo que se ve al abrir la app no es «lo que toca hoy»: se olvidan vencidas y todo lo capturado sin fecha. |
| 4 | **Alta rápida real**: los botones «+ Tarea», «+ Gasto» y «+ Nota» del dashboard son enlaces a la página, no abren el formulario. | Capturar un gasto cuesta tres toques y un cambio de pantalla; en la calle se abandona. |
| 5 | **Cronómetro persistente**: el tiempo vive en estado de React. Recargar, cerrar la pestaña o cambiar de app lo pierde; en segundo plano el `setInterval` se ralentiza y descuenta minutos. | Estudiar con el móvil bloqueado —el caso normal— produce sesiones con menos tiempo del real o ninguna. |
| 6 | **Protección del dato local**: backup solo manual, sin recordatorio, sin exportación periódica y sin `navigator.storage.persist()`. IndexedDB puede ser desalojado por el navegador. | Local-first sin copia es un solo incidente (limpiar datos, cambiar de móvil) para perder meses de historial. |
| 7 | **Finanzas sin mes anterior ni edición**: los totales son siempre del mes en curso, no hay selector de mes, los movimientos no se pueden editar (solo borrar) y la lista corta a 30. Tampoco hay CSV, que el roadmap deja pendiente. | No se puede revisar «cómo fue noviembre» ni corregir un importe mal tecleado; el histórico solo sirve para mirar. |
| 8 | **Tareas sin repetición ni orden útil**: no hay tareas recurrentes, el listado va por `createdAt` y no hay filtro «vencidas» ni «hoy». | Las rutinas (lavar ropa, entregas semanales) se re-crean a mano y lo urgente queda enterrado bajo lo último añadido. |
| 9 | **Sin presupuesto**: se ve lo gastado por categoría, pero no un límite ni lo que queda. | Saber que has gastado 180 € en Ocio no cambia la decisión de mañana; saber que te quedan 20 € sí. |
| 10 | **Métricas y ajustes con callejones sin salida**: métricas fijas a 14 días sin selector; el campo «Google» de Ajustes dice «No se usa todavía» y no hace nada. | Dos pantallas prometen control que no existe; el usuario deja de fiarse de los números. |

## Mejoras propuestas (máximo 10, priorizadas)

| # | Mejora | Problema que resuelve | Esfuerzo (S/M/L) | Impacto (1-5) |
|---|---|---|---|---|
| 1 | **Copia de seguridad automática**: `navigator.storage.persist()`, recordatorio cada 7 días si no hay export, y export programado a fichero con File System Access API (fallback: descarga). | Hueco 6: pérdida total por desalojo o cambio de dispositivo. | S | 5 |
| 2 | **Vista «Hoy» real + alta rápida**: el dashboard lista vencidas, de hoy y sin fecha (con selector «hoy / esta semana»), y los botones abren el modal de alta sin salir de la pantalla. | Huecos 3 y 4: la pantalla de entrada no muestra lo que toca y capturar cuesta demasiado. | M | 5 |
| 3 | **Bloques recurrentes materializados**: al abrir una semana, generar las instancias de los bloques `daily`/`weekly` (o expandirlos en lectura), con «borrar esta / todas». | Hueco 2: el horario deja de valer la semana siguiente. | M | 5 |
| 4 | **Avisos locales**: permiso de notificaciones, resumen a la hora configurada y aviso «empieza en 10 min» para el siguiente bloque, mientras la app esté abierta o instalada. | Hueco 1: el interruptor de Ajustes no hace nada. | M | 4 |
| 5 | **Cronómetro por marcas de tiempo**: guardar `startedAt` en IndexedDB, calcular el transcurrido al montar y al volver a foco; recuperar sesión tras recarga. | Hueco 5: sesiones perdidas o mal medidas al bloquear el móvil. | S | 4 |
| 6 | **Tareas recurrentes y orden por urgencia**: campo «repetir» (diario/semanal/días), regeneración al completar, y orden por vencimiento + prioridad con filtro «vencidas». | Hueco 8: rutinas manuales y urgencias enterradas. | M | 4 |
| 7 | **Navegación mensual y edición en Finanzas**: selector de mes, editar movimiento, filtro por categoría y rango, exportar CSV. | Hueco 7: histórico consultable y corrección de errores. | M | 4 |
| 8 | **Presupuesto mensual por categoría**: límite por categoría en Ajustes o en Finanzas, barra de restante y aviso al superar el 80 %. | Hueco 9: el gasto por categoría no guía ninguna decisión. | M | 4 |
| 9 | **Autoguardado de notas**: guardar al cerrar el modal o cada 2 s, y avisar antes de descartar cambios. | Cerrar una nota larga por un toque fuera del modal la borra sin confirmación. | S | 3 |
| 10 | **Selector de rango en Métricas** (7/30/90 días o mes natural) y quitar el campo «Google» muerto de Ajustes. | Hueco 10: números que no se pueden mirar a la escala que interesa. | S | 3 |

## Las 3 que harías primero y por qué (máx 10 líneas)

1. **Backup automático + `persist()`.** Es lo único que puede destruir el producto entero: sin backend, un desalojo de IndexedDB o un móvil nuevo se llevan todo. Cuesta una tarde y no depende de nada más.
2. **Vista «Hoy» real con alta rápida.** Es la pantalla que se abre a diario y hoy miente: oculta vencidas y lo capturado sin fecha, y capturar exige un cambio de pantalla. Sin esto, el resto de módulos se consultan cada vez menos.
3. **Bloques recurrentes + avisos.** Convierte Semana de maqueta en horario: el bloque de clase existe todas las semanas y el móvil avisa diez minutos antes. Los avisos sin recurrencia avisarían de bloques que ya no están.

Las tres son de esfuerzo S/M, no tocan el modelo de datos más allá de añadir campos opcionales y se prueban a mano en un día.

## Lo que NO añadirías y por qué (máx 5 líneas)

- **OAuth de Google Calendar y push con la app cerrada**: exigen backend y proyecto en la nube; rompen la promesa local-first por dos funciones que el `.ics` y los avisos locales cubren a medias.
- **Sincronización entre dispositivos o cuentas**: convierte un proyecto personal en un servicio con autenticación y servidor que mantener.
- **Conexión bancaria (PSD2) e IA conversacional**: backend, licencias y coste recurrente para algo que un CSV cubre.
