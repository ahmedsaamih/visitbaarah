#!/bin/bash
# Puts the island checks back in /tmp/iw (it is wiped on every restart) and starts the site on a throwaway database.
# Usage: bash scripts/island/check/setup.sh          then look at http://192.168.100.39:3111
P=$(cd "$(dirname "$0")/../../.." && pwd); mkdir -p /tmp/iw/out /tmp/pt; cp "$P"/scripts/island/check/* /tmp/iw/; cp "$P"/scripts/e2e/*.mjs /tmp/pt/
cd /tmp/iw && [ -d node_modules/playwright ] || { npm init -y >/dev/null; npm i --silent playwright@1.56.1; }
cd /tmp/pt && [ -d node_modules/pg ] || { npm init -y >/dev/null; npm i --silent @electric-sql/pglite @electric-sql/pglite-socket pg; }
cat > env.sh <<V
export DATABASE_URL=postgres://postgres:postgres@127.0.0.1:55432/postgres?sslmode=disable
export ADMIN_SESSION_SECRET=local-test-secret-local-test-secret-1234 NEXT_PUBLIC_BASE_URL=http://localhost:3111 NEXT_PUBLIC_ISLAND_TEST=1
export ADMIN_PASSWORD_HASH='$(cd "$P" && node -e "console.log(require('bcryptjs').hashSync('local-test-pass',8))")'
V
. ./env.sh
if ! ss -ltn | grep -q :55432; then (setsid nohup node db.mjs > db.log 2>&1 &); sleep 4; cd "$P" && npx drizzle-kit push --force | tail -1 && (cd /tmp/pt && node test-data.mjs live); fi
bash /tmp/iw/serve.sh
