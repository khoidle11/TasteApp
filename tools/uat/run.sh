#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."

# One container per run. Never consume an inherited database or provider secret.
id=$(node -p "require('node:crypto').randomBytes(12).toString('hex')")
name="taste-uat-$id"
password=$(node -p "require('node:crypto').randomBytes(24).toString('hex')")
export CLERK_SECRET_KEY='' GOOGLE_MAPS_GEOCODING_API_KEY='' NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY='' EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=''
export TASTEAPP_RUN_DB_INTEGRATION_TESTS=0

cleanup() {
  docker rm -f -v "$name" >/dev/null || echo "Check Docker cleanup for $name" >&2
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

docker run --detach --rm --name "$name" --label tasteapp.uat=true \
  --publish 127.0.0.1::5432 --tmpfs /var/lib/postgresql/data:rw,size=256m \
  --env POSTGRES_USER=tasteapp_test --env POSTGRES_DB=tasteapp_test \
  --env POSTGRES_PASSWORD="$password" postgres:16-alpine >/dev/null

port=$(docker port "$name" 5432/tcp | cut -d: -f2)
[[ "$port" =~ ^[0-9]+$ ]]
export DATABASE_URL="postgresql://tasteapp_test:$password@127.0.0.1:$port/tasteapp_test?schema=public"
export TEST_DATABASE_URL="$DATABASE_URL"
echo "Running $name on loopback port $port"
for attempt in {1..60}; do
  if docker exec "$name" pg_isready -h 127.0.0.1 -U tasteapp_test -d tasteapp_test >/dev/null; then break; fi
  if [[ $attempt == 60 ]]; then echo "Postgres did not become ready" >&2; exit 1; fi
  sleep 1
done

pnpm run db:generate
pnpm run db:migrate:deploy
pnpm run check
TASTEAPP_RUN_DB_INTEGRATION_TESTS=1 pnpm --filter @tasteapp/api test
node tools/uat/catalog.mjs
