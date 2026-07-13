#!/usr/bin/env bash
set -euo pipefail

DB_USER="${POSTGRES_USER:-data}"
DB_MAIN="${POSTGRES_DB:-import_data}"
DB_TEST="${DB_MAIN}_test"
CONTAINER="import-data-postgres"

echo "Ensuring test database ${DB_TEST} exists..."

docker exec "$CONTAINER" psql -U "$DB_USER" -d "$DB_MAIN" -tAc \
  "SELECT 1 FROM pg_database WHERE datname='${DB_TEST}'" \
  | grep -q 1 \
  || docker exec "$CONTAINER" psql -U "$DB_USER" -d "$DB_MAIN" -c "CREATE DATABASE ${DB_TEST}"

echo "✅ Test database ready: ${DB_TEST}"
