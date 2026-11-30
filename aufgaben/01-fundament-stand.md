# Auftrag 1 – Stand am 29.11.2026

Gebaut ohne Server, weil der netcup-Server noch nicht bestellt ist. Alles Lokale ist getestet; alles, was den Server braucht, ist geschrieben, aber noch nicht dort gelaufen.

## Was jetzt geht (lokal getestet)

| Aufgabe | Stand |
| --- | --- |
| 1 Lokal starten | Payload 3.94.2 + Next.js 16.4.6 + PostgreSQL 16 (`app/`). Start mit einem Befehl über `docker compose up` (Docker-Datei ungetestet, ohne Docker getestet). Produktions-Build und Start auf leerer Datenbank getestet, Migration läuft beim Start automatisch. |
| 5 E-Mail | Versand über SMTP aus Umgebungsvariablen, austauschbar. Ohne SMTP steht der Link im Terminal. Echter Versand braucht das Postfach. |
| 6 Datenmodell | Künstler*innen mit Raum (Folge aus Werken und Texttafeln), Werke mit fünf Wandtypen ohne feste Obergrenze, Werkreihen, Ausstellungen, Termine, Anfragen mit Status und Sammel-ID, Bewerbungen mit Stimmen, Seiten, Schlagworte, Bilder, Dateien, Startseite, Einstellungen. Entwürfe und Versionsverlauf für Künstler*innen, Werke, Reihen, Seiten und Startseite. |
| 7 Rollen | Admin, Redaktion, Künstler*in, Interessent*in (Beirat folgt). Getestet: eigene Inhalte, verbergen statt löschen, Preis nur angemeldet, „verkauft" ohne Preis, Künstler*innen nie im Admin, Interessent*in löscht sich selbst. |
| 8 Login per Link | Fertig mit 15 Tests (gültig, zweiter Aufruf, abgelaufen, falsch, unbekannte Adresse, gleichzeitige Klicks, Spam, Limits, Passwort gesperrt, Weiterleitung). Im Browser durchgespielt: Link anfordern, Zwischenseite, Admin-Dashboard. |
| 9 Bildablage | S3-Schnittstelle mit einem S3-Testserver geprüft; ohne S3 auf der Festplatte. Größen in WebP und AVIF, Zoom 3000 px, Seitenverhältnis gespeichert, nichts beschnitten. |
| 10 Sicherung | `deploy/backup.sh` und `restore.sh` mit restic. Lokal Sicherung und Wiederherstellung von Datenbank und Bildern erfolgreich getestet. |

Tests: `cd app && pnpm test` → 27 bestanden (S3-Test zusätzlich mit S3-Server).

## Was fehlt (braucht den Server oder eine Entscheidung)

- 2 Server einrichten, 3 Live und Test, 4 Ausliefern über GitHub: geschrieben (`deploy/`, `.github/workflows/`, `docs/betrieb.md`), **nicht getestet**.
- Echter Mailversand und SPF/DKIM/DMARC: braucht das Postfach.
- Sicherung auf dem externen Speicher und Wiederherstellung auf dem Server.
- Bunny Stream: nur das Feld für die Video-ID; Anbindung in Schritt 2.

## Neu dazugekommen

Bibliotheken: `@payloadcms/storage-s3`, `@payloadcms/email-nodemailer` (nodemailer), `@payloadcms/translations` (Admin auf Deutsch), `sharp`; nur für Entwicklung und Tests: `vitest`, `vite-tsconfig-paths`, `tsx`, `cross-env`, `dotenv`, `pg`.
Auf dem Server: Caddy (HTTPS), restic (Sicherung). Images liegen in der GitHub Container Registry (gehört zu GitHub, privat).

## Abweichungen und Fragen an Nils

1. **S3-Software auf dem eigenen Server** ist noch nicht gewählt (z. B. Garage oder SeaweedFS, beide Open Source). Bis dahin liegen Bilder im Docker-Volume.
2. **Anbieter für die zweite Sicherung** (Konzept: z. B. Hetzner Storage Box). Kostet monatlich etwas.
3. **SMTP-Zugang:** Das Konzept sagt „Einstellung im Redaktionsbereich". Ich habe Server und Passwort in die Umgebungsvariablen gelegt, damit das Passwort nicht in Datenbank und Sicherung steht. Absender und Limits sind im Redaktionsbereich. Einverstanden?
4. **Freigabe für Live:** GitHub bietet Freigabe-Knöpfe bei privaten Repos nur im Enterprise-Tarif. Die Bestätigung ist deshalb der manuelle Start „Ausliefern → live".
5. **Wer legt Konten an:** Team-Konten nur der Admin; die Redaktion darf Künstler*innen und Interessent*innen anlegen. Passt das?
6. **Standardsprache** im Redaktionsbereich und als Rückfall ist Deutsch. Richtig?
7. **Hochaufgelöste Bilder:** Original und Zoom-Variante sind derzeit über ihre Datei-Adresse abrufbar. „Nur im Raum, nicht als freie Datei" wird in Schritt 2 gelöst (z. B. Originale privat, Zoom nur in Kacheln oder mit zeitlich begrenzter Adresse). Vorschlag dazu folgt mit Schritt 2.
8. **Text der Anmelde-Mail** ist Platzhalter. Anrede entschieden am 30.11.2026: alle werden geduzt, auch Interessent*innen.
9. **Node.js:** Payload verlangt inzwischen mindestens 22.23.5 (Konzept nennt 22.23.4).
10. Bildverarbeitung läuft beim Upload direkt, noch nicht über die Warteschlange. Aufräumen alter Links und nie bestätigter Konten kommt mit der Warteschlange.
