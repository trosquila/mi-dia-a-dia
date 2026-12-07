#!/usr/bin/env python3
"""Registro de métricas por funcionalidad entregada.

La única métrica que decide si delegar compensa es el TIEMPO DEL PADRE, junto al
coste real y la tasa de acierto a la primera. Sin esto, todo lo demás son opiniones.

Uso:
    python metrica.py --funcionalidad "histórico de precios" --minutos 30 --usd 0 \
        --gate si --reintentos 1
    python metrica.py --resumen

El CSV vive en docs/metricas.csv (cabecera automática).
"""

from __future__ import annotations

import argparse
import csv
import os
from datetime import date
from pathlib import Path

FIELDS = ["fecha", "funcionalidad", "minutos_padre", "usd", "gate_primera", "reintentos", "notas"]


def csv_path() -> Path:
    return Path(os.environ.get("METRICAS_CSV", "docs/metricas.csv"))


def append(args: argparse.Namespace) -> None:
    path = csv_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    nuevo = not path.exists()
    with path.open("a", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=FIELDS)
        if nuevo:
            writer.writeheader()
        writer.writerow(
            {
                "fecha": date.today().isoformat(),
                "funcionalidad": args.funcionalidad,
                "minutos_padre": args.minutos,
                "usd": f"{args.usd:.4f}",
                "gate_primera": args.gate,
                "reintentos": args.reintentos,
                "notas": args.notas or "",
            }
        )
    print(f"añadida a {path}")


def summary() -> None:
    path = csv_path()
    if not path.exists():
        print("aún no hay métricas")
        return
    rows = list(csv.DictReader(path.open(encoding="utf-8")))
    if not rows:
        print("CSV vacío")
        return
    minutos = sum(float(r["minutos_padre"] or 0) for r in rows)
    usd = sum(float(r["usd"] or 0) for r in rows)
    primera = sum(1 for r in rows if r["gate_primera"].lower() in ("si", "sí", "true", "1"))
    print(f"entregas: {len(rows)}")
    print(f"minutos del padre: {minutos:.0f} (media {minutos / len(rows):.1f})")
    print(f"coste: {usd:.4f} USD (media {usd / len(rows):.5f})")
    print(f"gate a la primera: {primera}/{len(rows)} ({100 * primera / len(rows):.0f}%)")
    print("con 10 entregas esto ya sirve para decidir; con menos, es anécdota")


def main() -> int:
    parser = argparse.ArgumentParser(description="Métricas por funcionalidad")
    parser.add_argument("--funcionalidad")
    parser.add_argument("--minutos", type=float, help="minutos reales del padre, cronometrados")
    parser.add_argument("--usd", type=float, default=0.0)
    parser.add_argument("--gate", choices=["si", "no"], default="si")
    parser.add_argument("--reintentos", type=int, default=0)
    parser.add_argument("--notas")
    parser.add_argument("--resumen", action="store_true")
    args = parser.parse_args()

    if args.resumen:
        summary()
        return 0
    if not args.funcionalidad or args.minutos is None:
        parser.error("hacen falta --funcionalidad y --minutos (o usa --resumen)")
    append(args)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
