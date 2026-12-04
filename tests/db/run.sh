#!/usr/bin/env bash
# يشغّل الترحيلات واختبارات RLS على قاعدة Postgres محلية فارغة.
# الاستخدام: PGHOST=/tmp/pgtest1 PGPORT=55432 bash tests/db/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
export PGUSER="${PGUSER:-postgres}"
DB="rls_test_$$"
createdb "$DB"
trap 'dropdb --if-exists "$DB" >/dev/null 2>&1 || true' EXIT
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f tests/db/supabase_stub.sql >/dev/null
for f in supabase/migrations/*.sql; do
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f" >/dev/null
done
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f tests/db/rls_test.sql
