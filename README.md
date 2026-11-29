# lart.gallery

Gemeinnützige digitale Galerie für unabhängige Künstler*innen („L'ART"). Privates Repository.

- `CLAUDE.md` – Bauanleitung für Claude Code (gilt)
- `docs/konzept.md` – Konzept (Quelle der Wahrheit)
- `docs/betrieb.md` – lokal starten, Server, Ausliefern, Zurückrollen, Sicherung
- `aufgaben/` – Aufträge und Stand
- `app/` – Anwendung: Payload 3 + Next.js
- `deploy/` – Server-Aufbau (Docker Compose, Skripte)
- `prototype/lart-prototype.html` – klickbarer Prototyp, Vorlage für Aufbau und Verhalten
- `design/style.css` – Gestaltungsgrundlage

Schnellstart lokal: `cd app && cp .env.example .env && docker compose up`, dann http://localhost:3000/admin.
