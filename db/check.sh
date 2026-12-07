#!/usr/bin/env bash
# Puerta de aceptación del esquema: aplica db/schema.sql en el Postgres de pruebas y
# ejecuta db/verify.sql. Sale 0 solo si imprime "ESQUEMA VERDE".
set -euo pipefail
cd "$(dirname "$0")/.."

docker inspect middb >/dev/null 2>&1 || {
  docker run -d --name middb -e POSTGRES_PASSWORD=test -e POSTGRES_DB=midia -p 5433:5432 postgres:16-alpine >/dev/null
  sleep 6
}

docker exec middb rm -rf /db >/dev/null 2>&1 || true
docker cp db middb:/db >/dev/null
docker exec middb psql -U postgres -d midia -v ON_ERROR_STOP=1 -q -f /db/verify.sql
