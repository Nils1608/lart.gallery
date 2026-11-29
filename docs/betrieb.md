# Betrieb – lart.gallery

Stand: 29.11.2026. Für Nils Dorn und die Entwickler*in, die vor dem Start prüft und absichert.
**Was hier „ungetestet" heißt, lief noch nicht auf dem Server**, weil es den Server noch nicht gibt.

## Aufbau

```
app/        Payload 3 + Next.js (Redaktionsbereich unter /admin, später öffentliche Seite)
deploy/     Server: Docker Compose (Caddy, PostgreSQL, Live, Test), Skripte für Ausliefern und Sicherung
.github/    GitHub Actions: Prüfen und Ausliefern
docs/       Konzept und diese Beschreibung
```

Versionen: Payload 3.94.2, Next.js 16.4.6, Node 22.23.5 (Payload verlangt mindestens 22.23.5), PostgreSQL 16, pnpm 10.

## Lokal entwickeln

Mit Docker, ein Befehl:

```
cd app
cp .env.example .env        # PAYLOAD_SECRET setzen: openssl rand -hex 32
docker compose up
```

Ohne Docker (eigene PostgreSQL-Datenbank): `pnpm install`, `pnpm dev`.

Platzhalter-Inhalte (erfundene Künstler*innen, erzeugte Bilder): `pnpm seed` (ersetzt alle Inhalte, nicht die Konten).

Demo-Datei (eine einzige HTML-Datei zum Weitergeben, mit allen Bildern, Video und Ton): `pnpm demo` → `app/demo/.build/lart-demo.html`. Sie nutzt dieselben Bausteine wie die echte Seite (`app/src/components/pages`, `room`, `site`); nur Daten, Adressen (#) und die Umschalter oben sind Demo. Anmeldung und Anfrage sind darin nur simuliert, nichts wird verschickt.

Bei jeder Änderung an `app/` baut GitHub die Demo selbst (Actions → „Demo bauen", Datei bleibt außerhalb des Repos): fertig als Download unter Releases → „Demo (aktuell)" (nur für Personen mit Zugriff auf das Repo) und 90 Tage als Artifact am Lauf. Der Lauf braucht etwa 10 Minuten.

Aufbau der Seiten: Die Bausteine in `components/pages` bekommen schlanke Daten (`lib/viewData.ts`) und holen nichts selbst. Auf dem Server wandelt `lib/adapt.ts` die Payload-Daten um, in der Demo kommen sie aus dem Export. Wer eine Seite ändert, ändert sie damit für beide. Kalenderlinks laufen über `lib/ics.ts` (die Demo ersetzt es).

Erstes Admin-Konto: `pnpm create-admin du@example.org "Name"`. Danach unter http://localhost:3000/admin die Adresse eingeben. Ohne SMTP-Daten wird keine Mail verschickt; der Anmeldelink steht im Terminal.

Prüfen: `pnpm typecheck`, `pnpm test` (braucht die Datenbank `lart_test`, siehe `.env.test`).
S3-Test zusätzlich: `S3_ENDPOINT=… S3_ACCESS_KEY_ID=… S3_SECRET_ACCESS_KEY=… pnpm test`.

Datenmodell ändern: lokal arbeiten (die Datenbank passt sich an), danach `pnpm migrate:create <name>` und die Migration mit einchecken. Auf dem Server laufen offene Migrationen beim Start automatisch.

## Anmeldung per Link (Sicherheit, zum Prüfen)

Dateien: `app/src/auth/`, `app/src/collections/Users.ts`, Tests in `app/tests/int/magic-link.int.spec.ts`.

- Ein Konto pro Person, Rolle als Feld (admin, redaktion, kuenstler, interessent). Ins Payload-Admin kommen nur admin und redaktion.
- Passwörter gibt es nicht. Payload braucht intern eins; es wird zufällig erzeugt. Die Anmeldung mit Passwort, „Passwort vergessen" und „Passwort zurücksetzen" sind gesperrt.
- Link: 32 Byte Zufall, gespeichert wird nur der SHA-256-Hash. 15 Minuten gültig (Einstellung), einmalig. Das Einlösen ist ein einzelner SQL-Befehl, deshalb gelingt bei gleichzeitigen Klicks nur einer.
- **Zwischenseite:** Der Link öffnet eine Seite mit Knopf, erst der Knopf (POST) meldet an. Grund: Mail-Programme und Virenscanner öffnen Links automatisch und würden einen Link sonst verbrauchen.
- Danach eine Payload-Sitzung (Cookie `payload-token`, HttpOnly, SameSite=Lax, im Betrieb Secure) für 30 Tage. Abmelden beendet die Sitzung auf dem Server.
- Weiterleitung nach dem Anmelden nur auf Pfade derselben Seite (gegen das Umleiten auf fremde Seiten).
- Spam-Schutz ohne Fremddienst: verstecktes Feld `website`, Mindest-Ausfüllzeit, höchstens 5 Links pro Adresse und 20 pro Netzwerk und Stunde (Einstellungen). Adresse und Netzwerk werden nur als Hash mit dem Server-Geheimnis gezählt.
- Die Antwort verrät nicht, ob es ein Konto gibt. Interessent*innen werden mit Name, E-Mail und Rolle angelegt; die Adresse gilt als bestätigt, wenn der erste Link eingelöst ist. Künstler*innen und Team können sich nicht selbst registrieren.
- Netzwerk-Adresse: nur hinter Caddy aus `X-Forwarded-For` (`TRUST_PROXY=1`).
- Kein Gravatar im Admin (würde die Adresse an einen Fremddienst geben).

## Server einrichten (einmalig, ungetestet)

Voraussetzung: netcup RS 1000 G12.5 mit Ubuntu 24.04, Zugang per SSH-Schlüssel.

1. Grundschutz: nur SSH-Schlüssel, Root-Login aus, `ufw` mit 22, 80, 443; `unattended-upgrades` für Sicherheitsupdates; Docker Engine mit Compose.
2. DNS bei der Domain: `A`/`AAAA` für `lart.gallery`, `www.lart.gallery` und `test.lart.gallery` auf den Server.
3. Ordner `/opt/lart/deploy` mit dem Inhalt von `deploy/`. Dort anlegen (nie ins Repository):
   - `.env` nach `.env.example` (Datenbank-Passwort, Zugang zur Testumgebung)
   - `.env.live` und `.env.test` nach `.env.app.example`, je mit **eigenem** `PAYLOAD_SECRET`
   - `.env.backup` (siehe Sicherung)
4. Image-Zugriff: Auf dem Server einmal `docker login ghcr.io` mit einem GitHub-Token, das nur Pakete lesen darf.
5. Start: `docker compose --env-file .env up -d`. HTTPS holt Caddy automatisch.
6. Erstes Admin-Konto: in `.env.live` (und `.env.test`) `BOOTSTRAP_ADMIN_EMAIL=…` setzen, Container neu starten, unter `/admin` per Link anmelden, Variable wieder entfernen. Greift nur, solange es noch kein Konto gibt.

Die Testumgebung ist durch Benutzername und Passwort vor der ganzen Seite geschützt und nicht indexierbar.

## Ausliefern und Zurückrollen

GitHub-Secrets (Repository → Settings → Secrets and variables → Actions):
`SSH_HOST`, `SSH_USER`, `SSH_KEY` (eigener Schlüssel nur für das Ausliefern), `SSH_KNOWN_HOSTS` (Ausgabe von `ssh-keyscan lart.gallery`). Ausgeliefert wird mit einfachem `ssh`, ohne fremde Actions, die den Schlüssel sehen.

- **Einschalten:** Solange der Server fehlt, prüft GitHub nur. Wenn er steht: Settings → Secrets and variables → Actions → Variables → `DEPLOY_ENABLED` = `true`.
- **Jede Änderung auf `main`:** Prüfen (Typen, Tests, Build) → Image bauen (Tag = Commit) → automatisch auf **Test**.
- **Live:** In GitHub unter Actions → „Ausliefern" → Run workflow → `live`, Stand `from-test`. Das ist die Bestätigung. (Freigabe-Knöpfe für Umgebungen gibt es bei privaten Repos erst im Enterprise-Tarif.)
- **Zurückrollen:** ebenso, Stand `previous` (der Stand davor) oder ein bestimmter Commit. Auf dem Server direkt: `./deploy.sh live previous`.
- Vor jedem Live-Wechsel sichert `deploy.sh` die Datenbanken. Hat ein Update die Datenbank verändert (Migration), reicht das Zurückrollen des Codes nicht: dann zusätzlich die Datenbank aus dieser Sicherung wiederherstellen (siehe unten). Migrationen deshalb möglichst nur erweitern, nicht löschen.
- Nach jedem Wechsel prüft das Skript, ob die Seite antwortet; sonst meldet es den Befehl zum Zurückrollen.

## Sicherung und Wiederherstellung

Werkzeug: restic (verschlüsselt, mit Prüfsummen). Ziel: zweiter EU-Speicher außerhalb des netcup-Servers. **Anbieter noch zu wählen** (Konzept nennt als Beispiel die Hetzner Storage Box).

- `deploy/.env.backup`: `RESTIC_REPOSITORY=…`, `RESTIC_PASSWORD=…`. Das Passwort zusätzlich offline aufbewahren; ohne es ist die Sicherung wertlos.
- Täglich 3:30 Uhr: `lart-backup.timer` und `lart-backup.service` nach `/etc/systemd/system/` kopieren, dann `systemctl enable --now lart-backup.timer`.
- Gesichert: beide Datenbanken (`pg_dump`), Bilder und Dateien beider Umgebungen. 30 Tage Aufbewahrung, danach automatisch gelöscht; bei jedem Lauf eine Stichprobenprüfung.
- Wiederherstellen: `./restore.sh list`, dann `./restore.sh db latest lart_live` (legt `lart_live_restore` an, die laufende Datenbank bleibt unberührt) und `./restore.sh files latest /tmp/restore`. Zum Umschalten die Datenbank in `.env.live` auf die wiederhergestellte zeigen lassen oder umbenennen.
- **Lokal getestet (29.11.2026):** Sicherung von Datenbank und 128 Bilddateien, Wiederherstellung in eine neue Datenbank mit gleichen Zeilenzahlen, Dateien identisch. **Auf dem Server noch einmal vollständig testen** (vor dem Start, danach in festen Abständen).

## Bildspeicher

Die Seite spricht Bilder und Dateien über eine S3-kompatible Schnittstelle an (`@payloadcms/storage-s3`), ohne festen Anbieter. Mit `S3_ENDPOINT` gehen Original und alle Größen dorthin (lokal mit einem S3-Testserver geprüft). Ohne `S3_ENDPOINT` liegen sie im Volume des Containers. Auf dem Server fehlt noch die Wahl der S3-Software (offen).

Bilder: Original bleibt unverändert. Größen 480, 960, 1600 px in WebP und AVIF, dazu 3000 px WebP für den Zoom. Nur die Breite ist vorgegeben, nichts wird beschnitten oder vergrößert. Seitenverhältnis und „mindestens 3000 px" werden beim Upload gespeichert.
