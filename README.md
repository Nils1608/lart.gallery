<p>
  <img src="docs/assets/social-preview.png" alt="L'ART – Eine digitale Galerie für unabhängige Kunst" width="100%">
</p>

# L’ART

**Gemeinnützige digitale Galerie für unabhängige Künstler\*innen.** Besucher\*innen betreten Räume, sehen Werke und fragen direkt an. Verkauft wird auf der Seite nichts.

> Privates Repository. Prototyp mit **Platzhalter-Werken und -Texten**, keine echten Personen.

<p>
  <img src="docs/assets/screens-mobile.png" alt="Handy: Schwelle, Wand, verschiebbare Panorama-Wand mit Mini-Karte, Blatt mit Anmeldung, Skulptur als Installation" width="100%">
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screen-desktop-home.png" alt="Startseite am Computer"></td>
    <td width="50%"><img src="docs/assets/screen-desktop-room.png" alt="Raum mit Blatt am Computer"></td>
  </tr>
</table>

## Was es gibt

| | |
| --- | --- |
| **Räume** | Schwelle, fünf Wandtypen (Einzelwerk, Gruppe, Detail, Text, Medien), skalierende Wand mit Mini-Karte, Zoom, Installationen über mehrere Wände |
| **Anfrage** | Im Blatt des Werks: Preis nur nach Anmeldung, Anmeldung per Link ohne Passwort, Anfrage geht direkt an die Künstler\*in |
| **Redaktion** | Payload-Admin auf Deutsch, Rollen, Entwürfe und Versionsverlauf |
| **Sichtbarkeit** | `/de` und `/en` mit hreflang, strukturierte Daten nach schema.org |

## Ordner

- `CLAUDE.md` – Bauanleitung für Claude Code
- `docs/konzept.md` – Konzept (Quelle der Wahrheit)
- `docs/betrieb.md` – lokal starten, Server, Ausliefern, Zurückrollen, Sicherung
- `aufgaben/` – Aufträge und Stand
- `app/` – Anwendung: Payload 3 + Next.js
- `deploy/` – Server-Aufbau (Docker Compose, Skripte)
- `prototype/` – erster klickbarer Prototyp (Vorlage für Verhalten und Gestaltung)
- `design/style.css` – Gestaltungsgrundlage

## Schnellstart lokal

```bash
cd app
cp .env.example .env      # PAYLOAD_SECRET setzen: openssl rand -hex 32
docker compose up         # oder: pnpm install && pnpm dev (eigene PostgreSQL)
pnpm seed                 # Platzhalter-Inhalte anlegen
```

Seite: http://localhost:3000 · Redaktion: http://localhost:3000/admin (Anmeldelink steht im Terminal)
