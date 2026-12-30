#!/usr/bin/env bash
# Use a throwaway checkout built from committed files. No application .env is copied.
set -euo pipefail
umask 077
case "${1:-}" in
  --identity) identity=yes;;
  "") identity=no;;
  *) echo "Usage: bash scripts/local-acceptance.sh [--identity]"; exit 2;;
esac
cd "$(git rev-parse --show-toplevel)"
bin=${PG_BIN:?Set PG_BIN to the local PostgreSQL bin directory}
test -x "$bin/initdb"
test -x "$bin/pg_ctl"
socket=$(docker context inspect --format '{{.Endpoints.docker.Host}}')
case "$socket" in unix:///*) ;; *) echo 'Local Docker socket required'; exit 1;; esac
work=$(mktemp -d /tmp/voyara-accept.XXXXXXXX)
trap 'case "$work" in /tmp/voyara-accept.????????) rm -rf -- "$work";; esac' EXIT
mkdir "$work/home" "$work/app"
revision=$(git rev-parse HEAD)
echo "Testing revision $revision"
git archive HEAD | tar -xf - -C "$work/app"
cd "$work/app"
env -i TEST_IDENTITY="$identity" PATH="$PATH" HOME="$work/home" PG_BIN="$bin" DOCKER_HOST="$socket" NEXT_TELEMETRY_DISABLED=1 NPM_CONFIG_USERCONFIG=/dev/null NPM_CONFIG_GLOBALCONFIG="$work/empty" bash <<'RUN'
set -euo pipefail
work=$HOME/..
pg="$work/pg"
cleanup(){
 for pid in ${server:-} ${rpc:-} ${issuer:-}; do kill "$pid" 2>/dev/null || true; done
 if test -f "$pg/postmaster.pid"; then "$PG_BIN/pg_ctl" -D "$pg" -w stop; fi
 if test -n "${cid:-}"; then docker stop "$cid" >/dev/null; fi
}
trap cleanup EXIT
port(){ node -e 'const s=require("node:net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})'; }
npm ci --no-audit --no-fund
(cd chains && npm ci --ignore-scripts --no-audit --no-fund && node tests/mint.mjs && node tests/evm.mjs)
sh scripts/recovery-drill.sh
cid=$(docker run -d --rm --pull never --tmpfs /var/lib/postgresql/data:rw -p 127.0.0.1::5432 -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=knowledge -v "$PWD/infrastructure/knowledge.sql:/docker-entrypoint-initdb.d/knowledge.sql:ro" pgvector/pgvector:pg17)
VOYARA_VECTOR_PORT=$(docker port "$cid" 5432/tcp|cut -d: -f2)
test -n "$VOYARA_VECTOR_PORT"
export VOYARA_VECTOR_PORT
dbport=$(port)
"$PG_BIN/initdb" --no-locale -E UTF8 -A trust -U postgres -D "$pg" > "$work/init"
"$PG_BIN/pg_ctl" -D "$pg" -l "$work/postgres.log" -o "-h 127.0.0.1 -k $work -p $dbport" -w start
export DATABASE_URL="postgresql://postgres@127.0.0.1:$dbport/postgres"
appport=$(port)
export VOYARA_ORIGIN="http://127.0.0.1:$appport" TEST_PASSPORT=1
export PREVIEW_ORIGIN="$VOYARA_ORIGIN"
npm run db:migrate
npm run check
(cd chains && exec node issuer.mjs) &
issuer=$!
export SOLANA_LOCAL_GENESIS=fixture
node scripts/fixture-rpc.mjs &
rpc=$!
node_modules/.bin/next start -H 127.0.0.1 -p "$appport" &
server=$!
for attempt in {1..30};do
 for pid in "$server" "$rpc" "$issuer"; do kill -0 "$pid"; done
 if test -S chains/build/issuer.sock && node scripts/readiness-probe.mjs;then break;fi
 sleep 1
done
test -S chains/build/issuer.sock
node scripts/readiness-probe.mjs
node scripts/health-sample.mjs
for suite in readiness-browser booking-test ai-test dashboard-test; do
 for pid in "$server" "$rpc" "$issuer"; do kill -0 "$pid"; done
 node "scripts/$suite.mjs"
done
# Stop only the temporary cluster created by this run. Restart the app to
# discard pooled database connections before checking outage behaviour.
kill "$server"
wait "$server" || true
server=
"$PG_BIN/pg_ctl" -D "$pg" -w stop
node_modules/.bin/next start -H 127.0.0.1 -p "$appport" &
server=$!
for attempt in {1..30}; do
 kill -0 "$server"
 if curl -q -s --max-time 3 -o /dev/null "$VOYARA_ORIGIN/api/health";then break;fi
 sleep 1
done
node scripts/health-sample.mjs --down
"$PG_BIN/pg_ctl" -D "$pg" -l "$work/postgres.log" -o "-h 127.0.0.1 -k $work -p $dbport" -w start
node scripts/health-sample.mjs
if [[ "$TEST_IDENTITY" = yes ]];then
  kill "$server"
  wait "$server" || true
  server=
  VOYARA_ORIGIN=http://127.0.0.1:3000 bash scripts/identity-acceptance.sh
fi
RUN
printf '{"revision":"%s","localAcceptance":"passed","liveProviders":false,"identity":"%s"}\n' "$revision" "$identity"
