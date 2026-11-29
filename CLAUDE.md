# CLAUDE.md – lart.gallery („L'ART")

> Gilt (von Nils Dorn am 23.11.2026 gegengelesen und bestätigt). Änderungen nur nach Absprache mit Nils Dorn. Quelle der Wahrheit ist das Konzept (`docs/konzept.md`, Original im Claude-Dokument „lart.gallery – Konzept"). Bei Widerspruch gilt das Konzept. Wo hier **OFFEN** steht, ist nichts entschieden: nicht raten, nachfragen.

## Worum es geht
Digitale Galerie für unabhängige Künstler*innen. Besucher*innen betreten „Räume" (Folgen von Wänden), sehen Werke und können anfragen. Verkauft wird auf der Seite nichts. lart.gallery leitet Anfragen an die Künstler*in weiter.

Sprachen: Deutsch und Englisch (Französisch zurückgestellt). Sichtbarer Text: DE „Werke ansehen →", EN „View works →"; auf der Schwelle EN „Enter →".

## Stack (entschieden)
- Payload CMS **3.x** (aktuelle stabile Version, MIT, selbst gehostet bei netcup, Deutschland). **Nicht** Payload 4 (Beta). Eigene Anpassungen im Admin klein halten, Standardmittel von Payload nutzen, damit ein späterer Wechsel auf 4 machbar bleibt.
- Eigenes Frontend mit Next.js für die öffentliche Seite **und** den Künstlerbereich (im Design der Seite, mit Live-Vorschau; Künstler*innen kommen nie in den Payload-Admin). Der Redaktionsbereich läuft im Payload-Admin.
- Bilder: sharp auf dem Server, große Variante wird nachgeladen.
- Video: Bunny Stream. Muss zum Start eingerichtet sein (Installationen brauchen Video und Ton).
- Statistik: Plausible, selbst gehostet. Kein Cookie-Banner; nur technisch notwendige Speicherung (Anmeldung, Sprache, Merkliste).
- E-Mail: Versand über das Postfach beim Hosting (mit Wechselklausel zu einem Dienst, falls nötig).
- Anmeldung: eigene Methode in Payload, Link per E-Mail ohne Passwort, 15 Minuten gültig, einmalig, Sitzung 30 Tage. Spam-Schutz unsichtbar plus Limits.
- Jobs: Payload-Warteschlange (Tagesmail, Sofort-Mail bei Verdacht, Bildverarbeitung).
- Hosting: eigener netcup Root Server nur für l'ART, RS 1000 G12.5 (4 dedizierte Kerne, 8 GB RAM, 128 GB NVMe). Alles auf diesem Server: Payload, Next.js, **PostgreSQL**, Plausible. Start mit 128 GB.
- Bildspeicher: von Anfang an über eine S3-kompatible Schnittstelle ansprechen, ohne festen Anbieter. Zum Start liegen die Bilder auf dem eigenen Server; ein späterer Umzug der Originale auf einen separaten Datenserver ist nur eine Einstellung. **OFFEN:** Anbieter und Zeitpunkt, wird später entschieden.
- Backup: Datenbank und Medien täglich, Kopie auf einem zweiten EU-Speicher außerhalb des netcup-Servers (z. B. Hetzner Storage Box), 30 Tage Aufbewahrung. Wiederherstellung vor dem Start einmal vollständig testen.
- Updates: über GitHub. Nach Bestätigung spielt ein automatisches Skript (GitHub Actions) die Änderung per Docker auf den Server; Zurückrollen auf einen früheren Stand muss möglich sein.
- Testumgebung: zweite, nicht öffentliche Adresse auf demselben Server (z. B. test.lart.gallery) mit eigener Datenbank. Änderungen gehen erst dort, dann live.

## Gestaltung (verbindlich)
Referenz: `design/style.css` und der Prototyp `prototype/lart-prototype.html`. Gestaltung nicht neu erfinden.
- **Der Prototyp ist Vorlage für Aufbau, Abstände und Verhalten, nicht für Code.** Den Code des Prototyps (eine einzelne HTML-Datei mit Platzhalter-Kunstwerken aus gezeichneten Formen) nicht kopieren, sondern sauber neu bauen.
- Weißer Grund, Anthrazit #26292D, **eine** Akzentfarbe Orange #F58220, nur für Flächen und Linien, **nie für Text** (Links bleiben anthrazit, mit orangem Unterstrich).
- Schriften Space Grotesk und Instrument Serif, selbst gehostet (keine Google-Fonts-Aufrufe).
- Icons: Phosphor. Buttons als Text-Link mit Pfeil und orangem Unterstrich.
- Tippflächen mindestens 44 pt. Referenzgerät 402 × 874.
- Barrierefreiheit: WCAG 2.2 AA, jedes Werk mit Bildbeschreibung.
- Die Gestaltungsregeln gelten für die öffentliche Seite und den Künstlerbereich. Der Payload-Admin (Redaktionsbereich) behält sein Standarddesign und wird nicht nach diesen Regeln umgebaut.

## Räume und Wände
- Ein Raum ist eine Folge aus Werken und Texttafeln. Wandtypen, alle ab dem Start: Einzelwerk, Gruppe, Detail, Text, Medien.
- Ein Werk kann mehrere Wände einnehmen (Installationen). Die Zahl ist nicht fest begrenzt, sondern wird fallweise im Raum festgelegt (Richtwert: etwa 6). Keine harte Grenze im Code. Installation zeigt „Installation k/m", einen Abschnitt auf dem Fortschrittsbalken und den Block „Für Kurator*innen".
- **Bildformate:** jedes Seitenverhältnis. Ein Bild wird **nie** verzerrt, gestreckt oder beschnitten. Seitenverhältnis wird beim Upload gelesen.
- **Skalierende Wand:** Passt ein Werk in den Bildschirm, ist es ganz und ohne Scrollen sichtbar. Würde es unter die Mindestgröße (Startwert: ein Drittel des verfügbaren Platzes, von Nils Dorn am 29.11.2026 bestätigt (vorher: Hälfte); als Einstellung vorsehen, nicht fest einbauen) schrumpfen, wird die Wand größer und ist verschiebbar. Gruppen wachsen immer horizontal.
- **Mini-Karte** unten rechts in verschiebbaren Wänden: ganzes Werk plus sichtbarer Ausschnitt, Tippen oder Ziehen springt.
- **Zoomansicht:** Das X zum Schließen sitzt immer oben rechts an derselben Stelle.
- **OFFEN (nur Entwurf im Prototyp):** Geste zum Werkwechsel. Im Prototyp verschiebt Wischen das Bild in einer verschiebbaren Wand, Werkwechsel per Pfeil oder Miniatur.

## Rollen und Bereiche
- Vier Rollen, jede sieht nur, was sie braucht: Team Admin (voller Zugriff), Team Redaktion (ohne Einstellungen und endgültiges Löschen), Beirat (nur lesen und abstimmen, erst wenn er steht), Künstler*in (nur der eigene Bereich), dazu Interessent*in (nur eigenes Profil und Merkliste, kann es selbst löschen). Details: Konzept „Rollen und Rechte".
- Künstlerbereich: Upload, Bearbeiten (Formular mit Live-Vorschau, sofort live, mit Verlauf).
- Redaktionsbereich: „Heute zu tun", fünf Bereiche, Anfragen mit Status, Aufnahme (Einladung → Upload → Abstimmung → Zugang).
- Verbergen statt löschen. Eine Anfrage pro Künstler*in. Details und Status: Konzept, Kapitel Technik.

## Sichtbarkeit (SEO und GEO, von Anfang an)
- Inhalte als einzelne Felder pflegen; daraus automatisch strukturierte Daten nach schema.org (Person, Kunstwerk, Ausstellung).
- Jede Seite hat eigenen Text, jedes Werk eine Bildbeschreibung, die mit übersetzt wird.
- Jede Sprache hat eigene Adressen (/en/…, /de/…) mit hreflang, **ohne** automatische Umleitung; die gemerkte Sprache wechselt nur die Adresse.
- robots.txt: Such-Crawler erlaubt, KI-Trainings-Crawler ausgeschlossen. Hochaufgelöste Bilder gibt es nur im Raum, nicht als freie Datei.

## Regeln für die Arbeit
- Konzept lesen, bevor etwas gebaut wird, das hier nur angerissen ist.
- Nils Dorn baut mit Claude Code; vor dem Start prüft und sichert eine Entwickler*in die Umsetzung ab (Sicherheit, Anmeldung, Backup). Dafür sauber dokumentieren.
- Nichts erfinden, was nicht entschieden ist. Offene Punkte als Frage an Nils Dorn zurückgeben.
- Rückfrage bei neuen **Diensten**, Kosten oder allem, was Daten an Dritte gibt. Kleine Bibliotheken ohne Rückfrage, aber im Bericht am Ende nennen. Keine Tracking- oder Fremd-Dienste, die Cookies setzen.
- Texte im Prototyp sind Platzhalter, nicht übernehmen.
- Kleine Schritte, pro Schritt lauffähig und testbar. Am Ende jedes Schritts: was geht jetzt, was fehlt noch.

## Reihenfolge (entschieden)
1. **Fundament:** Server netcup, Domain lart.gallery verbinden (Domain ist auf Nils Dorn registriert), Payload 3 mit Datenmodell, E-Mail-Versand, Login per Link.
2. **Öffentliche Seite:** Startseite, Künstler*innen, Raum mit allen fünf Wandtypen, Werkschild, Anfrage, Bilder mit Zoom und Mini-Karte, Video über Bunny Stream. Befüllung zunächst direkt im Admin.
3. **Bereiche:** Künstlerbereich, Redaktionsbereich.
4. **Start-Reife:** Barrierefreiheit, Datenschutz und Impressum, Backup (täglich, an zwei Orten), Plausible, Test mit fünf Personen.

Erster Schritt: Fundament. „Fertig, wenn": Payload läuft auf dem Server, ein Testnutzer kann sich per Link anmelden und die Mail kommt an, ein Werk lässt sich mit Bild anlegen.
