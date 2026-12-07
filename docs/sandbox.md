# Sandbox de los subagentes (Docker)

## Por qué

Hoy los subagentes heredan `terminal` y `file` sobre la máquina real: escriben en
`C:/Users/...` y ejecutan shell con tus permisos, sobre modelos gratuitos que no controlas.
Un `AGENTS.md`, un README o una web leída con instrucciones maliciosas es ejecución de código
en tu equipo. Es el único riesgo del sistema con daño irreversible.

## Receta (Hermes ya lo trae, es configuración)

Hermes soporta un backend de terminal en contenedor. La imagen oficial existe y se puede
verificar sin descargarla:

```bash
docker manifest inspect nousresearch/hermes-sandbox:desktop | head -3
```

Configuración, en `~/.hermes/config.yaml`:

```yaml
terminal:
  backend: "docker"
  cwd: "/workspace"
  timeout: 180
  lifetime_seconds: 300
  docker_image: "nousresearch/hermes-sandbox:desktop"
  docker_mount_cwd_to_workspace: true    # monta el cwd de arranque en /workspace
  docker_run_as_host_user: true          # los ficheros quedan a tu nombre, no root
```

Y límites de recursos (afectan a todos los backends de contenedor):

```yaml
container_cpu: 1
container_memory: 5120
container_disk: 51200
container_persistent: true
```

## Qué consigue y qué no

| Consigue | No consigue |
|---|---|
| Shell y escritura dentro de un contenedor | Aislar el *modelo*: el prompt sigue saliendo a un tercero |
| El contenedor solo ve `/workspace` | Evitar que un hijo toque ficheros del repo montado |
| Sin acceso a `C:/Users/...`, ni a tu `.env` de Hermes | Sustituir al allowlist de ficheros: sigue haciendo falta |

## Montaje recomendado

1. Crear un **git worktree** del repo y arrancar Hermes con el cwd dentro de ese worktree.
   `docker_mount_cwd_to_workspace` monta ese cwd, no tu carpeta personal.
2. En ese worktree **no debe haber `.env`** ni claves. Si un hijo lo necesita para compilar,
   usa variables de entorno del contenedor, no un fichero.
3. Revisar el diff y hacer merge desde el padre.

## Cuidado al activarlo

El backend de terminal es **global**: al cambiarlo, tus propios comandos también pasan a correr
dentro del contenedor y las rutas de Windows (`C:/Users/...`) dejan de existir. Hay que:

- arrancar Hermes con el cwd ya dentro del worktree, y
- usar rutas de contenedor (`/workspace/...`) desde ese momento.

Por eso no lo he activado en caliente en la sesión de trabajo: habría roto el acceso al repo a
mitad de una tarea. Se activa al empezar una sesión nueva, con el worktree preparado.

## Verificación mínima tras activarlo

```bash
# dentro de una sesión con el backend docker
pwd                      # debe ser /workspace...
ls /                     # no debe listar Users/
test -f /c/Users/salin/AppData/Local/hermes/.env && echo "MAL: ve tus claves" || echo "ok: sin acceso a .env"
```
