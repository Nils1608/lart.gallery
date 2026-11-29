#!/usr/bin/env bash
# Tägliche Sicherung: beide Datenbanken und alle Medien, verschlüsselt mit restic,
# auf einen zweiten EU-Speicher außerhalb des netcup-Servers. 30 Tage Aufbewahrung.
#   ./backup.sh           alles (täglich per systemd-Timer oder cron)
#   ./backup.sh db-only   nur Datenbanken (vor jedem Live-Update)
#
# Benötigt in deploy/.env.backup (nie ins Repository):
#   RESTIC_REPOSITORY=sftp:uXXXX@uXXXX.your-storagebox.de:/lart   (Anbieter noch zu wählen)
#   RESTIC_PASSWORD=...          (Schlüssel! zusätzlich offline aufbewahren)
set -euo pipefail
cd "$(dirname "$0")"
set -a; [ -f .env.backup ] && . ./.env.backup; [ -f .env ] && . ./.env; set +a

MODE=${1:-all}
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

# Datenbank-Dump. PG_DUMP kann zum Testen ersetzt werden.
PG_DUMP=${PG_DUMP:-"docker compose --env-file .env exec -T postgres pg_dump -U ${POSTGRES_USER:-lart} -Fc"}
for db in ${BACKUP_DATABASES:-lart_live lart_test}; do
  $PG_DUMP "$db" > "$WORK/$db.dump"
done

PATHS=("$WORK")
if [ "$MODE" = all ]; then
  # Medien-Volumes (lokale Ablage). Liegen Bilder im S3-Speicher, hier dessen Datenordner angeben.
  for v in ${BACKUP_VOLUMES:-media_live documents_live media_test documents_test}; do
    if [ -d "$v" ]; then p="$v"; else p=$(docker volume inspect -f '{{ .Mountpoint }}' "deploy_$v" 2>/dev/null | tr -d '[:space:]'); fi
    if [ -n "$p" ] && [ -d "$p" ]; then PATHS+=("$p"); else echo "WARNUNG: $v nicht gefunden" >&2; fi
  done
fi

restic snapshots >/dev/null 2>&1 || restic init
restic backup --tag "$MODE" "${PATHS[@]}"
restic forget --keep-daily 30 --keep-within 30d --prune
restic check --read-data-subset=5%
echo "Sicherung ($MODE) fertig: $(date -Is)"
