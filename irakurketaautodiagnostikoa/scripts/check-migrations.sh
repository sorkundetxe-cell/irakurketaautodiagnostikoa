#!/usr/bin/env bash
# Migrazio suntsitzaileak detektatzen ditu (CI-n exekutatzen da). Datuak ezabatzen dituen aldaketa batek berrikuspen eskuzkoa behar du.
set -euo pipefail
if grep -niE 'DROP TABLE|DROP COLUMN|TRUNCATE|DELETE FROM|DROP SCHEMA' drizzle/*.sql; then
  echo "ERROREA: migrazio batek datuak ezabatu ditzake. Berrikusi eskuz eta onartu esplizituki." >&2
  exit 1
fi
echo "Migrazioak ez-suntsitzaileak dira."
