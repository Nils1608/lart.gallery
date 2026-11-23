# Auftrag 1: Fundament

Lies zuerst `CLAUDE.md` und danach im Konzept (`docs/konzept.md`) die Kapitel Technik, „Rollen und Rechte", „Datenmodell" und „Login". Nichts bauen, was dort nicht steht. Bei Lücken fragst du Nils Dorn.

## Ziel
Ein lauffähiges Fundament auf dem netcup-Server, auf dem später die Seite wächst. Noch keine öffentliche Seite und kein Künstlerbereich.

## Von Nils Dorn vorher bereitzustellen
Ohne diese Dinge kannst du die Punkte 2 bis 5 nicht abschließen. Frage danach, bevor du anfängst:
- Zugang zum netcup-Root-Server (RS 1000 G12.5, nur für l'ART) per SSH-Schlüssel.
- Domain `lart.gallery`: DNS-Einträge für `lart.gallery`, `www` und die Testadresse (z. B. `test.lart.gallery`) auf den Server.
- Das Postfach beim Hosting für den E-Mail-Versand (SMTP-Daten).
- Bei GitHub: Platz für Geheimnisse (Secrets) im Repository. **Zugangsdaten gehören nie in den Code oder in dieses Repository.**

## Aufgaben
1. **Lokal starten:** Projekt mit Payload 3.x und Next.js anlegen, PostgreSQL als Datenbank, Docker für die Entwicklung. Läuft mit einem Befehl.
2. **Server einrichten:** Docker, Firewall, automatische Sicherheitsupdates, HTTPS. Nur nötige Ports offen.
3. **Zwei Umgebungen:** Live und Test (nicht öffentlich, eigene Datenbank, siehe `CLAUDE.md`).
4. **Updates:** GitHub-Skript, das eine bestätigte Änderung zuerst auf Test, nach Freigabe auf Live spielt. Zurückrollen auf den früheren Stand muss funktionieren; einmal gemeinsam vorführen.
5. **E-Mail-Versand:** über das Hosting-Postfach, die SMTP-Daten als Einstellung (austauschbar).
6. **Datenmodell** laut Konzept anlegen: Künstler*innen, Räume und Wände, Werke, Termine/Ausstellungen, Nutzer*innen, Anfragen mit Status. Nur anlegen, was im Konzept entschieden ist.
7. **Rollen** laut Konzept (Admin, Redaktion, Künstler*in, Interessent*in; Beirat erst später).
8. **Login per Link:** eigene Methode in Payload, Link per E-Mail, 15 Minuten gültig, einmalig, Sitzung 30 Tage, Spam-Schutz unsichtbar plus Limits. Schreibe dazu Tests (abgelaufener Link, zweiter Aufruf, falsche Adresse).
9. **Bildablage:** über eine S3-kompatible Schnittstelle (ohne festen Anbieter), zum Start lokal auf dem Server. Bilder werden mit sharp verkleinert; Seitenverhältnis beim Upload lesen und speichern.
10. **Sicherung:** täglich Datenbank und Medien, zweite Kopie auf externem EU-Speicher (Anbieter noch zu wählen, nachfragen), 30 Tage Aufbewahrung. Wiederherstellung einmal testen und kurz dokumentieren.

## Fertig, wenn
- Payload läuft auf Live und auf Test, beide über HTTPS erreichbar (Test nicht öffentlich).
- Ein Testnutzer meldet sich per Link an, die E-Mail kommt an.
- Ein Werk lässt sich mit Bild anlegen, das Seitenverhältnis ist gespeichert.
- Ein Update läuft über GitHub erst auf Test, dann auf Live, und lässt sich zurückrollen.
- Eine Sicherung wurde einmal erfolgreich wiederhergestellt.
- Kurze Beschreibung in `docs/betrieb.md`: wie man deployt, zurückrollt und wiederherstellt.

## Bericht am Ende
Was geht jetzt, was fehlt noch, welche kleinen Bibliotheken neu dazugekommen sind, welche Fragen offen sind.
