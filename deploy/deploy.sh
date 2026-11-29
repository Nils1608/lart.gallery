#!/usr/bin/env bash
# Auf dem Server: eine Umgebung auf einen bestimmten Stand bringen.
#   ./deploy.sh test <tag>     neuen Stand auf Test
#   ./deploy.sh live <tag>     freigegebenen Stand live
#   ./deploy.sh live from-test den Stand, der gerade auf Test läuft, live schalten
#   ./deploy.sh live previous  zurückrollen auf den vorherigen Live-Stand
# Jeder Stand ist ein Image mit dem Git-Commit als Tag. Der vorherige bleibt gemerkt.
set -euo pipefail
cd "$(dirname "$0")"

ENVNAME=${1:?test oder live}
TAG=${2:?Tag oder previous}
VAR=$( [ "$ENVNAME" = live ] && echo LIVE_TAG || echo TEST_TAG )
HIST=".history-$ENVNAME"

current=$(grep "^$VAR=" .env | cut -d= -f2-)
if [ "$TAG" = from-test ]; then
  TAG=$(grep "^TEST_TAG=" .env | cut -d= -f2-)
  [ -n "$TAG" ] || { echo "Auf Test läuft noch nichts."; exit 1; }
fi
[[ "$ENVNAME" =~ ^(test|live)$ ]] || { echo "Ungültige Umgebung: $ENVNAME"; exit 1; }
[[ "$TAG" =~ ^(previous|[a-f0-9]{7,40})$ ]] || { echo "Ungültiger Stand: $TAG"; exit 1; }
if [ "$TAG" = previous ]; then
  TAG=$(tail -n 2 "$HIST" | head -n 1)
  [ -n "$TAG" ] && [ "$TAG" != "$current" ] || { echo "Kein vorheriger Stand gefunden."; exit 1; }
  echo "Zurückrollen $ENVNAME: $current -> $TAG"
fi

# Vor jedem Live-Wechsel: Datenbank sichern (Migrationen lassen sich so rückgängig machen)
if [ "$ENVNAME" = live ]; then ./backup.sh db-only; fi

sed -i "s/^$VAR=.*/$VAR=$TAG/" .env
docker compose --env-file .env pull "app-$ENVNAME"
docker compose --env-file .env up -d "app-$ENVNAME"
echo "$TAG" >> "$HIST"

# Gesundheitsprüfung
for i in $(seq 1 30); do
  sleep 2
  if docker compose --env-file .env exec -T "app-$ENVNAME" wget -q -O /dev/null http://127.0.0.1:3000/admin/login; then
    echo "$ENVNAME läuft mit $TAG"; exit 0
  fi
done
echo "Gesundheitsprüfung fehlgeschlagen. Zurückrollen mit: ./deploy.sh $ENVNAME previous"
exit 1
