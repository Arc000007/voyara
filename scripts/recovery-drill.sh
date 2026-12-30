#!/bin/sh
# Uses only a new temporary PostgreSQL cluster and its own random local port.
set -eu
umask 077
bin=${PG_BIN:?Provide the absolute directory containing initdb and pg_ctl}
case "$bin" in /*) ;; *) exit 2;; esac
work=$(mktemp -d /tmp/voyara-drill.XXXXXXXX)
data="$work/fresh"
cleanup(){
  if [ -e "$data/postmaster.pid" ]; then "$bin/pg_ctl" -D "$data" -w stop || return; fi
  case "$work" in /tmp/voyara-drill.????????) rm -rf -- "$work";; esac
}
trap cleanup EXIT
export HOME="$work"
port=$(node -e 'const s=require("net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')
export DATABASE_URL="postgresql://postgres@127.0.0.1:$port/postgres"
start(){
 "$bin/pg_ctl" -D "$data" -l "$work/log" -o "-h 127.0.0.1 -k $work -p $port" -w start
}
"$bin/initdb" --no-locale -E UTF8 -A trust -U postgres -D "$data" > "$work/init"
start
# Rehearse an upgrade from the last pre-enrollment schema in the throwaway cluster.
mkdir "$work/migrations"
cp -R prisma/migrations/000* prisma/migrations/001* prisma/migrations/migration_lock.toml "$work/migrations/"
cp prisma/schema.prisma "$work/schema.prisma"
cat > "$work/prisma.config.mjs" <<'JS'
export default {schema:"schema.prisma",migrations:{path:"migrations"},datasource:{url:process.env.DATABASE_URL}}
JS
node_modules/.bin/prisma migrate deploy --config "$work/prisma.config.mjs" > "$work/baseline"
node --input-type=module <<'JS'
import {Client} from "pg"
const db=new Client({connectionString:process.env.DATABASE_URL})
await db.connect()
await db.query("CREATE TABLE drill_marker AS SELECT 42 AS value")
await db.end()
JS
"$bin/pg_ctl" -D "$data" -w stop
cp -R "$data" "$work/snapshot"
start
node_modules/.bin/prisma migrate deploy > "$work/migrations.log"
node_modules/.bin/prisma migrate status
node --input-type=module <<'JS'
import {Client} from "pg"
const db=new Client({connectionString:process.env.DATABASE_URL})
await db.connect()
await db.query('SELECT enrollment FROM "Wallet" LIMIT 0')
await db.query('SELECT counts FROM "CrimeMonth" LIMIT 0')
await db.query("DROP TABLE drill_marker")
await db.end()
JS
"$bin/pg_ctl" -D "$data" -w stop
data="$work/snapshot"
start
node --input-type=module <<'JS'
import {Client} from "pg"
import assert from "node:assert/strict"
const db=new Client({connectionString:process.env.DATABASE_URL})
await db.connect()
assert.equal((await db.query("SELECT value FROM drill_marker")).rows[0].value,42)
assert.equal((await db.query('SELECT count(*)::int AS n FROM "_prisma_migrations" WHERE finished_at IS NOT NULL')).rows[0].n,19)
await assert.rejects(db.query('SELECT enrollment FROM "Wallet" LIMIT 0'),{code:"42703"})
await db.end()
console.log("Rollback to 0019 restored schema and marker")
JS
node_modules/.bin/prisma migrate deploy > "$work/reapply.log"
node_modules/.bin/prisma migrate status
node --input-type=module <<'JS'
import {Client} from "pg"
import assert from "node:assert/strict"
const db=new Client({connectionString:process.env.DATABASE_URL})
await db.connect()
assert.equal((await db.query("SELECT value FROM drill_marker")).rows[0].value,42)
await db.query('SELECT confirmation FROM "Booking" LIMIT 0')
await db.query('SELECT w.enrollment,i.delivered,p.cid FROM "Wallet" w,"Incident" i,"PublicBlock" p LIMIT 0')
await db.query('SELECT c.counts,q.observed FROM "CrimeMonth" c,"DirectoryQuote" q LIMIT 0')
await db.end()
console.log("Restored migrated schema and original synthetic marker")
JS
