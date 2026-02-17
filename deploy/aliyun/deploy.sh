#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
COMPOSE_FILE="$ROOT_DIR/deploy/aliyun/docker-compose.prod.yml"
ENV_FILE="$ROOT_DIR/.env.production"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "[ERROR] Missing $ENV_FILE"
  echo "Copy .env.production.example to .env.production and fill required values."
  exit 1
fi

echo "[1/5] Validate docker compose config"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" config >/dev/null

echo "[2/5] Build latest app image"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" build app

echo "[3/5] Run DB migrations"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" run --rm --no-deps \
  --entrypoint /bin/sh app -lc "pnpm prisma migrate deploy"

echo "[4/5] Start/upgrade services"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --remove-orphans

echo "[5/5] Print service status"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" ps

echo "Deployment finished."
