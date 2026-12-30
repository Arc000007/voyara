#!/usr/bin/env bash
# Run from a clean temporary build only. Never start or reconfigure existing services.
set -euo pipefail
umask 077
[[ "$DATABASE_URL" =~ ^postgresql://postgres@127\.0\.0\.1:[0-9]+/postgres$ ]]
[[ "$VOYARA_ORIGIN" = http://127.0.0.1:3000 ]]
[[ "$DOCKER_HOST" = unix://* ]]
[[ ! -f .env && ! -f .env.local ]]
network=
mail=
identity=
server=
cleanup(){
 if [[ -n "$server" ]]; then kill "$server" 2>/dev/null || true;fi
 if [[ -n "$identity" ]]; then docker stop "$identity" >/dev/null || true;fi
 if [[ -n "$mail" ]]; then docker stop "$mail" >/dev/null || true;fi
 if [[ -n "$network" ]]; then docker network rm "$network" >/dev/null || true;fi
}
trap cleanup EXIT
network=$(docker network create "voyara-identity-$(node -p 'crypto.randomUUID()')")
mail=$(docker run -d --rm --pull never --network "$network" --network-alias mail -p 127.0.0.1:8025:8025 axllent/mailpit:v1.35.1)
# Only the temporary issuer receives this one-run bootstrap value.
fixture=$(node -p 'crypto.randomBytes(32).toString("hex")')
identity=$(KC_BOOTSTRAP_ADMIN_PASSWORD="$fixture" docker run -d --rm --pull never --network "$network" -p 127.0.0.1:8080:8080 \
 -e KC_BOOTSTRAP_ADMIN_USERNAME=local_operator -e KC_BOOTSTRAP_ADMIN_PASSWORD -e KC_HOSTNAME=http://127.0.0.1:8080 \
 -v "$PWD/infrastructure/voyara-realm.json:/opt/keycloak/data/import/voyara-realm.json:ro" \
 -v "$PWD/infrastructure/theme:/opt/keycloak/themes/voyara:ro" \
 quay.io/keycloak/keycloak:26.8.4 start-dev --import-realm)
node_modules/.bin/next start -H 127.0.0.1 -p 3000 > "$HOME/app.log" 2>&1 &
server=$!
for attempt in {1..90};do
 kill -0 "$server"
 if curl -qfs --max-time 3 http://127.0.0.1:8080/realms/voyara/.well-known/openid-configuration >/dev/null;then break;fi
 sleep 1
done
kill -0 "$server"
test "$(docker inspect --format '{{.State.Running}}' "$identity")" = true
test "$(docker inspect --format '{{.State.Running}}' "$mail")" = true
KC_PASSWORD="$fixture" node scripts/identity.mjs
KC_PASSWORD="$fixture" node scripts/auth-test.mjs
