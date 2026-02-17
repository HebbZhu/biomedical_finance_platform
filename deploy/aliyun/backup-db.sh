#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENV_FILE="$ROOT_DIR/.env.production"
BACKUP_DIR="$ROOT_DIR/backups"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "[ERROR] Missing $ENV_FILE"
  exit 1
fi

mkdir -p "$BACKUP_DIR"

# Load DATABASE_URL from env file
set -a
source "$ENV_FILE"
set +a

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "[ERROR] DATABASE_URL is empty."
  exit 1
fi

stamp="$(date +%Y%m%d-%H%M%S)"
outfile="$BACKUP_DIR/biovaluation-$stamp.dump"
file_name="$(basename "$outfile")"

echo "Creating backup: $outfile"
docker run --rm \
  -e DATABASE_URL="$DATABASE_URL" \
  -v "$BACKUP_DIR:/backups" \
  postgres:16-alpine \
  sh -lc "pg_dump \"\$DATABASE_URL\" -Fc -f \"/backups/$file_name\""

echo "Backup completed: $outfile"
