#!/usr/bin/env bash
# Runs every test of supabase/tests, each in its own throwaway Postgres container.
# Usage: scripts/test-sql.sh [file.test.sql ...]
set -uo pipefail
cd "$(dirname "$0")/.."
name="uttt-sql-test-$$"
trap 'docker rm -f "$name" >/dev/null 2>&1' EXIT
if [ $# -eq 0 ]; then set -- $(cd supabase/tests && ls ./*.test.sql); fi
failed=0
for file in "$@"; do
  test=$(basename "$file")
  # The tests were written with three different mount points.
  docker run --rm -d --name "$name" -e POSTGRES_PASSWORD=p \
    -v "$PWD/supabase:/s:ro" -v "$PWD/supabase:/supabase:ro" -v "$PWD/test-vectors:/test-vectors:ro" \
    -v "$PWD/supabase/migrations/20261128000001_oauth_profile_provisioning.sql:/mig.sql:ro" \
    postgres:16 >/dev/null || exit 1
  # The image starts a temporary server first; only the final one listens on TCP.
  until docker exec "$name" pg_isready -q -h 127.0.0.1 -U postgres; do sleep 0.5; done
  if out=$(docker exec "$name" psql -q -v ON_ERROR_STOP=1 -U postgres -f "/s/tests/$test" 2>&1); then
    echo "ok   $test"
  else
    echo "FAIL $test"; echo "$out" | tail -15; failed=1
  fi
  docker rm -f "$name" >/dev/null
done
exit $failed
