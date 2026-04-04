#!/bin/bash
# SQLite backup script for english-learner
set -euo pipefail

DB_PATH="$(cd "$(dirname "$0")/.." && pwd)/data/phrases.db"
BACKUP_DIR="$(cd "$(dirname "$0")/.." && pwd)/backups"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/phrases_${TIMESTAMP}.db"
MAX_BACKUPS=30

mkdir -p "${BACKUP_DIR}"

if [ ! -f "${DB_PATH}" ]; then
  echo "Database not found: ${DB_PATH}"
  exit 1
fi

sqlite3 "${DB_PATH}" ".backup '${BACKUP_FILE}'"

gzip "${BACKUP_FILE}"

# Rotate old backups
ls -1t "${BACKUP_DIR}"/phrases_*.db.gz 2>/dev/null | tail -n +$((MAX_BACKUPS + 1)) | xargs -r rm

echo "Backup created: ${BACKUP_FILE}.gz"
echo "Total backups: $(ls -1 "${BACKUP_DIR}"/phrases_*.db.gz 2>/dev/null | wc -l)"
