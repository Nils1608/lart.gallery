#!/usr/bin/env bash
# Wiederherstellung aus der Sicherung.
#   ./restore.sh list                         Sicherungen anzeigen
#   ./restore.sh db <snapshot|latest> <db> [ziel-db]
#        spielt die Datenbank <db> aus der Sicherung in <ziel-db> (Standard: <db>_restore)
#   ./restore.sh files <snapshot|latest> <zielordner>
#        holt alle gesicherten Dateien (Medien) in einen Ordner
# Ziel-Datenbank wird neu angelegt; bestehende Daten werden NICHT überschrieben,
# außer ziel-db ist ausdrücklich die laufende Datenbank.
set -euo pipefail
cd "$(dirname "$0")"
set -a; [ -f .env.backup ] && . ./.env.backup; [ -f .env ] && . ./.env; set +a

PSQL=${PSQL:-"docker compose --env-file .env exec -T postgres psql -U ${POSTGRES_USER:-lart}"}
PG_RESTORE=${PG_RESTORE:-"docker compose --env-file .env exec -T postgres pg_restore -U ${POSTGRES_USER:-lart} --no-owner"}

case "${1:-}" in
  list) restic snapshots ;;
  db)
    SNAP=${2:?snapshot}; DB=${3:?datenbank}; TARGET=${4:-${DB}_restore}
    TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
    restic restore "$SNAP" --target "$TMP" --include "/**/$DB.dump"
    FILE=$(find "$TMP" -name "$DB.dump" | head -1)
    $PSQL -d postgres -c "DROP DATABASE IF EXISTS \"$TARGET\";" -c "CREATE DATABASE \"$TARGET\";"
    $PG_RESTORE -d "$TARGET" < "$FILE"
    echo "Datenbank $DB aus $SNAP nach $TARGET wiederhergestellt." ;;
  files)
    SNAP=${2:?snapshot}; DEST=${3:?zielordner}
    restic restore "$SNAP" --target "$DEST"
    echo "Dateien nach $DEST wiederhergestellt." ;;
  *) sed -n '2,10p' "$0"; exit 1 ;;
esac
