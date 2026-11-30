# Realitätsnaher Prototyp – Stand am 29.11.2026

Teile von Schritt 2 (öffentliche Seite) sind vorgezogen, damit das Konzept greifbar wird. Läuft lokal mit `pnpm seed` und `pnpm dev`. **Alle Werke und Texte sind Platzhalter**, keine echten Personen.

## Was geht

- **Seiten:** Startseite „Hängung“ (große Wand mit fester Reihenfolge Ausstellung → Eröffnung in 4 Wochen → Spotlight, Weitere Räume auf einer Linie mit Badges, „Künstlerinnen im Fokus" als Karte am Ende, Termine mit Datumsblock, About), Künstler*innen mit Filter „Künstlerinnen", Profil (Werk zuerst, Sprungleiste, Werkreihen, Über, Termine mit .ics), Ausstellungen mit Kalender, Über und Rechtsseiten, Merkliste auf dem Gerät.
- **Raum:** Schwelle (Titel, Satz, Werkzahl und Dauer automatisch, Ton-Hinweis, „Eintreten →"), Fortschrittsbalken mit Abschnitt für Installationen, „Installation k/m", alle fünf Wandtypen, skalierende Wand mit Mini-Karte (Tippen oder Ziehen springt), Gruppen wachsen horizontal, Zoom mit X immer oben rechts, Werkschild immer sichtbar, Pfeile und Miniaturen am Computer, Wischen am Handy, Tastatur.
- **Blatt:** Preis in genau einem von drei Fällen, Anmeldung per Link direkt im Blatt (führt zurück zum Werk mit offenem Blatt), Anfrage mit Spam-Schutz, „Für Kurator*innen" bei Installationen, Merken, Vergrößern.
- **Anfrage:** geht an die Künstler*in (Status „Weitergeleitet"); Galerist*innen und Spam landen „Zur Prüfung" bzw. „Spam".
- **Sprachen:** `/de` und `/en` mit hreflang; `/` führt zur gemerkten Sprache, sonst Englisch.
- **SEO/GEO:** schema.org (ArtGallery, Person, VisualArtwork, ExhibitionEvent). Bis zum Start `noindex`.
- **Teilen:** kurze Adresse `lart.gallery/a/name` (führt zum Profil in der gemerkten Sprache, sonst Englisch) und QR-Code als SVG/PNG, erzeugt auf dem eigenen Server. Im Profil „Teilen“, „Link kopieren“, „QR-Code“; im Redaktionsbereich bei jeder Künstler*in. Kurzname nach der ersten Veröffentlichung gesperrt (nur Admin), frühere Namen leiten weiter.
- **Digitale Visitenkarte:** Bild für Socials (Beitrag 4:5, Story 9:16 mit Rand für die App-Bedienelemente), am Handy direkt teilbar; dieselbe Karte als Link-Vorschau (Open Graph). QR-Code als Bild kopierbar.
- **Fotografie und Video:** Fotografin D mit Fotos (Editionen, ein Panorama, ein Schwarz-Weiß-Bild) und einer eigenständigen Videoarbeit ohne Ton.
- **Redaktionsbereich:** L'ART-Logo statt Payload-Logo, sonst Standarddesign.
- **Demo-Datei:** `pnpm demo` baut eine einzelne HTML-Datei (ca. 9 MB) mit allen Platzhaltern; Anmeldung und Anfrage simuliert, Umschalter „Als angemeldet ansehen".
- **Repo-Auftritt:** README mit Vorschaubild und Bildschirmfotos.
- Tests: 36 (davon 5 für die skalierende Wand).

## Platzhalter

Acht Positionen (A–H) für die Bandbreite: Malerei, Fotografie, Skulptur, Video, Ton, Druckserie, Tondo, Diptychon, Textil mit Webdetails, Keramik, generative Kunst, Tusche, Collage, Skizzenbuch, Miniatur. Erzeugte Bilder (organische Formen, Hard-Edge, generative Linien, Tusche, Collage, Textil), 3D-Skulptur mit Drehvideo, 3D-Architekturszenen als Platzhalter für Fotografie und Video, erzeugte Tonspur, eine Zeichnung von Pixabay. Quellen: `app/src/seed/assets/QUELLEN.md`.

## Neu dazugekommen

Bibliotheken: `@phosphor-icons/react` (Icons), `server-only`, `qrcode` (QR-Codes, ohne Fremddienst); Bildkarten über `next/og` (in Next.js enthalten), Schriften dafür als WOFF in `app/src/og/fonts`; nur für Entwicklung: `three` (3D-Platzhalter), `pg`, `esbuild` (Demo-Datei). Schriften Space Grotesk und Instrument Serif liegen selbst gehostet in `app/public/fonts` (SIL OFL).

## Abweichungen und Fragen an Nils

1. **Startadresse `/`:** führt zur gemerkten Sprache, sonst zu **Englisch**. Keine Erkennung über Browser oder Standort. Englisch als Standard ist meine Annahme.
2. **Anfrage ohne Konto:** Das Konzept sagt „angemeldet genügt die Nachricht, sonst einmalig Name, E-Mail und Rolle". Im Prototyp meldet man sich zuerst per Link an und schreibt danach die Nachricht. So wird nichts von einer unbestätigten Adresse verschickt. Einverstanden?
3. **Geste zum Werkwechsel (OFFEN):** umgesetzt wie im Entwurf: Wischen wechselt das Werk, in verschiebbaren Wänden verschiebt es das Bild. Werkwechsel am Handy per Miniaturen (entschieden am 30.11.2026), vorher gab es dort keinen Weg aus verschiebbaren Wänden.
4. **Video und Ton:** laufen im Prototyp als Datei vom eigenen Server (Feld „Datei, nur bis Bunny Stream eingerichtet ist"). Bunny Stream folgt.
5. **Filter „Künstlerinnen":** braucht ein Feld pro Profil. Angelegt als „Im Filter ‚Künstlerinnen' zeigen", nur nach Absprache mit der Künstler*in zu setzen.
6. **Kontaktformular im Profil** fehlt noch (Anfragen laufen über das Werk).
7. **Sammelanfrage aus der Merkliste** fehlt noch.
8. **Hochaufgelöste Bilder nur im Raum:** Zoom lädt die 3000-px-Variante, Dateiadressen sind aber noch frei abrufbar.
9. Texte der E-Mails und alle Inhaltstexte sind Platzhalter.
10. GitHub-Beschreibung und Vorschaubild kann ich nicht setzen (Rechte). Bitte selbst: Repo → Settings → Social preview → `docs/assets/social-preview.png`; Beschreibung über das Zahnrad bei „About".
11. **Mindestgröße der Wand (entschieden am 29.11.2026):** Startwert „ein Drittel“ statt „Hälfte“ (mit „Hälfte“ wurde auf dem Handy fast jedes Querformat verschiebbar). Bleibt eine Einstellung im Admin. In der Demo zum Vergleich umschaltbar („⅓ neu“, „½ bisher“, „erst ab 2:1“); „erst ab 2:1“ ist im Code nur vorbereitet und nicht aktiv.
12. **Größe im Raum:** Ein Miniaturformat (10 × 15 cm) erscheint an der Wand so groß wie ein Bild von 2 × 3 m; die echte Größe steht nur im Werkschild. Idee zum Entscheiden: optionaler Größenvergleich (z. B. Silhouette oder Maßstab) im Blatt.


## Prüfung Barrierefreiheit und Safari/iOS (29.11.2026)
- **axe (WCAG 2.2 AA + Best Practice)** über alle Seiten, beide Sprachen, Handy und Computer, dazu jede Wand der Räume, Werkschild, Anfrage und Zoom: keine Verstöße mehr. Behoben: zwei `main` auf dem Profil, Name des Sprachwechsels („EN – English" statt „English"), Hinweisleiste außerhalb eines Bereichs.
- **Tastatur:** Zoom nimmt den Fokus mit hinein und gibt ihn zurück; nach dem Schließen des Werkschilds kehrt der Fokus auf den Werkschild-Knopf zurück (vorher ging er verloren).
- **Safari/iOS:** WebKit ließ sich in der Arbeitsumgebung nicht installieren, deshalb **nicht auf einem echten iPhone getestet**. Per Code geprüft: `playsInline` bei Video, kein Autoplay, Eingabefelder 16 px (kein Zoom beim Tippen), `svh`, AVIF mit WebP-Rückfall. Ergänzt: Sicherheitsabstände für Notch und Home-Balken (`env(safe-area-inset-*)`). **Offen:** einmal auf einem echten iPhone durchklicken (Raum, Zoom, Werkschild, Video, Anmelde-Mail).
- **Nicht automatisch prüfbar, bleibt manuell:** Screenreader (VoiceOver), Qualität der Bildbeschreibungen, Tab-Reihenfolge im geöffneten Raum (kein Fokus-Fang im Raum).

## Prüfung in der Tiefe (29.11.2026, Raum und Zoom)
- **Fehler von mir behoben (Startseite):** Die Klasse der neuen Startseiten-Wand hieß wie die Raumbühne (`.stage`). Dadurch waren im Raum alle Bild- und Gruppenwände leer. Umbenannt in `hero__wall`; ein Test prüft jetzt, dass die Startseite keine Klassen des Raums verwendet.
- **Gefangen in verschiebbaren Wänden (Handy):** In jeder verschiebbaren Wand (Gruppen, Panoramen, hohe Bilder, im Querformat fast jedes Bild) gab es keinen Weg zum nächsten Werk: Wischen ist dort abgeschaltet, Pfeile und Miniaturen erschienen erst ab 1024 px. Zuerst baute ich dafür Pfeile neben das Werkschild; am 30.11.2026 wurden sie auf Wunsch von Nils Dorn durch Miniaturen ersetzt: eine verschiebbare Reihe mit den echten Bildern unter dem Werkschild (mindestens 44 px Tippfläche, im Querformat rechts neben dem Werkschild). Die Reihe heißt je Wand „Titel, k / n“. Das war auch eine Lücke bei WCAG 2.5.1 (Wischen ist eine Pfadgeste und braucht eine Alternative mit einem Tipp).
- **Video und Mini-Karte:** Ziehen am Zeitbalken des Videos oder an der Mini-Karte löst keinen Werkwechsel mehr aus.
- **Tastatur:** Eine verschiebbare Wand ist jetzt per Tab erreichbar (Bereich „Bild verschieben“); dort verschieben die Pfeiltasten das Bild statt das Werk zu wechseln.
- **Balken am Computer:** Tippfläche 34 × 44 px statt 28 × 18; Kontrast der Balken zum Grund jetzt über 3:1 (vorher fast unsichtbar).
- **Geprüft ohne Befund:** leere Wände in vier Größen (320 und 402 Hochformat, 874 × 402 Querformat, 1280), Werkschild und Anmeldung im Blatt (scrollt), Fokus nach Zoom und Werkschild, axe über alle Wände.
- **Noch nicht geprüft:** echte Touch-Gesten auf einem Gerät (Mini-Karte ziehen, Pinch), Vorladen des nächsten Bildes auf dem echten Server.


## ALTCHA statt reCAPTCHA (30.11.2026)
- Vor jedem Versand eines Anmeldelinks löst der Browser im Hintergrund eine Rechenaufgabe (altcha-lib, Open Source, auf dem eigenen Server, keine Cookies). Gilt für die Anmeldung im Werkschild und im Redaktionsbereich. Jede Lösung gilt einmal und zehn Minuten (Replay-Schutz in `login-requests`, Migration `altcha_replay`).
- In der Demo ohne Server entfällt die Aufgabe.
- Grenzen: Die Aufgabe (bis 100.000 Versuche, am Handy etwa 1 bis 3 Sekunden) bremst einfache Bots und teure Massenversuche, hält aber keinen gezielten Angreifer auf. Dafür bleiben die Limits pro Adresse und Netzwerk.
- Anmeldung im Werkschild nur noch mit E-Mail-Adresse. Name und Rolle folgen bei der ersten Anfrage im Blatt (`needsProfile`); der Server antwortet für bekannte und unbekannte Adressen gleich. Der Redaktions-Login legt nie Konten an.
- Offen: Konten ohne bestätigten Link bleiben in der Datenbank liegen; ein Aufräum-Job (z. B. nach 30 Tagen) ist noch nicht gebaut.

## Prüfung in der Tiefe: Merkliste (30.11.2026)
- **Zahl und Liste stimmten nicht überein:** Der Zähler im Kopf zählt die gemerkten Nummern auf dem Gerät, die Liste zeigte nur sichtbare Werke. Jetzt steht über der Liste „n gemerkte Werke sind zurzeit nicht sichtbar" mit Knopf „Aus der Merkliste entfernen". Nichts wird stillschweigend gelöscht, denn ein verborgenes Werk kann wiederkommen.
- **Netz- oder Serverfehler:** Die Seite blieb leer. Jetzt Meldung mit „Noch einmal versuchen".
- **Tastatur:** Nach „Entfernen" sprang der Fokus an den Seitenanfang; jetzt bleibt er in der Liste (beim letzten Werk auf dem Hinweis). Die Knöpfe nennen das Werk („Entfernen: Titel").
- **Verkauft:** Ein verkauftes Werk trägt in der Merkliste den Zusatz „verkauft".
- **Mehrere Tabs:** Änderungen in einem anderen Tab aktualisieren die Liste.
- **Offen (Rückfrage an Nils Dorn):** Auf dem iPhone kann Safari lokal gespeicherte Daten einer Seite löschen, wenn sie länger nicht besucht wurde. Die Merkliste kann dann verschwinden. Vorschlag: Angemeldete Interessent*innen behalten die Merkliste im Konto (Konzept nennt „Profil und Merkliste"), ohne Konto bleibt sie auf dem Gerät.

## Protokoll und „Heute zu tun | Erledigt" (30.11.2026)
- **Was geht jetzt:** Jeder Statuswechsel einer Anfrage oder Bewerbung wird im Protokoll festgehalten (Sammlung `activity-log`, Migration `protokoll`): Bereich, Bezeichnung, Von → Nach, Ergebnis in Worten, durch Team / Künstler*in / Automatik. Das Protokoll wird nur von den Hooks geschrieben, ist nur fürs Team lesbar und kann nicht geändert oder gelöscht werden. Ein Fehler beim Schreiben verhindert die eigentliche Änderung nie.
- **Ansicht:** Block oben auf der Admin-Startseite (`beforeDashboard`, nur Team). „Heute zu tun": neue Anfragen, „Zur Prüfung", Bewerbungen mit Unterlagen oder in Abstimmung, dazu weitergeleitete Anfragen ohne Antwort nach über 48 Stunden (überfällig, steht im Text und hat einen Rand in Fehlerfarbe). Sortiert: Überfälliges zuerst, dann das Älteste; Verdacht auf Spam („Zur Prüfung") steht zuletzt und wird nie überfällig (Nils Dorn, 30.11.2026: „Verdacht darf länger liegen"). „Erledigt": die letzten sieben Tage, nur was Team und Künstler*innen entschieden haben; was von selbst weitergeleitet wurde, steht als eine Zeile. Breit zwei Spalten, schmal zwei Reiter, Tippflächen mindestens 44 px, Standarddesign des Admins.
- **Tests:** Protokoll (Wer, Von, Nach; kein Eintrag bei gleichem Stand; Rechte), Sortierung, Sieben-Tage-Grenze, Automatik-Zählung, Darstellung (`todo.int.spec.ts`, `todoBoard.int.spec.tsx`).
- **Was fehlt noch:** Die Ansicht ist nur im Test gerendert, noch nicht im laufenden Admin angesehen (Anmeldung per Link braucht den echten Mailversand). „Texte zur Überprüfung" und „Verkaufsabfragen" sind im Datenmodell noch nicht abgebildet und deshalb nicht in der ersten Version. Die Tages-Mail mit derselben Gegenüberstellung ist beschlossen, aber noch nicht gebaut (Payload-Warteschlange). Die 48 Stunden sind ein Startwert im Code (`OVERDUE_HOURS`), noch keine Einstellung. Ein „Zurücknehmen" gibt es nicht; nur nachbauen, falls es gebraucht wird.

## Merkliste im Konto (30.11.2026)
- **Was geht jetzt:** Angemeldete behalten ihre Merkliste im Konto (Feld `savedWorks` am Nutzerkonto, Migration `merkliste_im_konto`, Endpunkt `/api/users/saved`: GET Liste, POST `{add, remove}`). Beim Anmelden wird die Liste vom Gerät mit der im Konto zusammengeführt. Danach gehen nur Änderungen an den Server, nie die ganze Liste, damit sich zwei Geräte nicht überschreiben. Maximal 500 Werke; Nummern ohne Werk werden ignoriert, verborgene Werke bleiben drin.
- **Abmelden** nimmt die Liste vom Gerät. Gehört die Liste auf dem Gerät einem anderen Konto, wird sie beim Anmelden verworfen (gemeinsam genutztes Gerät).
- **Ohne Netz:** Entfernte Werke merkt sich das Gerät und schickt sie beim nächsten Besuch nach, sonst käme ein entferntes Werk aus dem Konto zurück.
- **Datenschutz:** Nur die Person selbst kann ihre Merkliste lesen, auch Redaktion und Admin nicht. Sie wird mit dem Profil gelöscht. Die Datenschutzerklärung muss die Speicherung im Konto nennen (fachliche Prüfung vor dem Start).
- **Hinweis auf der Merkliste:** Ohne Anmeldung steht dort, dass die Liste nur auf diesem Gerät liegt.
- **Tests:** Server (Reihenfolge, Zusammenführen zweier Geräte, ungültige Eingaben, verborgenes Werk, Rechte, Löschen) und Browser-Abgleich (Zusammenführen, nur Änderungen, offline, anderes Konto, Abmelden).
- **Noch nicht geprüft:** im Browser mit echter Anmeldung und zwei Geräten; Safari-Verhalten. Ein anderes Gerät sieht Änderungen erst beim nächsten Seitenaufruf (kein Live-Abgleich).
- **Offen:** Wo sich Besucher*innen nur wegen der Merkliste anmelden können. Es gibt keinen eigenen Anmeldepunkt (Konzept); die Anmeldung steht im Werkschild und bei der Anfrage.

## Tages-Mail (30.11.2026)
- **Was geht jetzt:** Jeden Morgen um 7 Uhr (Zeitzone des Servers, im Container `TZ=Europe/Berlin`) verschickt die Payload-Warteschlange (Aufgabe `tages-mail`, Migration `warteschlange`) eine Mail an das Team: „Heute zu tun" (Überfälliges zuerst, Verdacht zuletzt) und „Gestern erledigt" (Kalendertag in Berlin, nur Team und Künstler*innen, Automatik als eine Zeile), mit Direktlinks. Der Betreff nennt die Zahl und das Überfällige.
- **Empfänger*innen:** Admin und Redaktion. Wer als abwesend markiert ist, bekommt sie nicht; sie geht an die Vertretung (wenn diese nicht selbst abwesend ist).
- **Höchstens einmal pro Tag** (Merker im Speicher von Payload), auch wenn der Server neu startet. Ohne Empfänger*in wird der Tag nicht als erledigt vermerkt.
- **Kein Versand an leeren Tagen** (nichts zu tun, nichts erledigt, nichts automatisch weitergeleitet). Das habe ich so entschieden; eine „Alles ruhig"-Mail wäre ein Lebenszeichen, aber auch Rauschen.
- **Testumgebung:** `JOBS_AUTORUN=false` in `deploy/compose.yml`, damit test.lart.gallery nie ans echte Team mailt. Auch in `.env.test` für die Tests.
- **Tests:** Tageszeitraum über die Zeitumstellung, Vertretung, Inhalt, leer, einmal pro Tag, Lauf über die Warteschlange.
- **Was fehlt noch:** Mailtext ist Platzhalter (reiner Text, Anrede offen). Die Sofort-Mail bei „Zur Prüfung" und bei überfälligen Fristen ist noch nicht gebaut. Nachfassen nach 48 Stunden und Verkaufsabfrage nach vier Wochen laufen noch nicht. Auf dem echten Server ungeprüft: Läuft der Zeitplan im Docker-Container (eine Instanz, `TZ` gesetzt)?

## Sofort-Mails (30.11.2026)
- **Zur Prüfung:** Landet eine Anfrage bei „Zur Prüfung" (heute nur Anfragen von Galerist*innen; Spam-Treffer gehen direkt auf „Spam" und lösen keine Mail aus), reiht die Anfrage selbst eine Aufgabe in die Warteschlange ein (`sofort-mail-pruefung`). Die Mail nennt Zahl, Grund und Direktlink, nie den Text der Anfrage. Mehrere Fälle stehen in einer Mail (bis 20 Zeilen, der Rest wird gezählt), zwischen zwei Mails liegen mindestens 15 Minuten; Fälle, die warten müssen, holt die Aufgabe später selbst nach. Jeder Fall wird einmal gemeldet.
- **Überfällig:** Aufgabe `ueberfaellig-mail`, stündlich von 8 bis 20 Uhr. Dieselbe Definition wie im Admin (weitergeleitet, über 48 Stunden ohne Antwort). Eine Mail für alle neu überfälligen, jede Anfrage einmal. Was in der Tages-Mail schon als überfällig steht, kommt nicht noch einmal. Verdacht „Zur Prüfung" wird nie überfällig.
- **Ohne Empfänger*in** bleibt ein Fall ungemeldet und wird später nachgeholt.
- **Migration** `sofort_mail` (neue Aufgabennamen in der Warteschlange). Tests: 9 neue, darunter die Flut mit 25 Fällen.
- **Spannung zu „Verdacht darf länger liegen":** Die Mail kommt sofort, die Ansicht macht den Fall aber nicht dringend. Das passt zusammen (Bescheid sofort, Entscheidung in Ruhe), sollte aber bewusst so bleiben.
- **Offen:** Mailtexte sind Platzhalter. Das Nachfassen bei der Künstler*in nach 48 Stunden (Konzept: geht automatisch an die Künstler*in bzw. Vertretung) ist ein eigener Schritt und noch nicht gebaut; die Mail an das Team hier ist nur der Hinweis „überfällig".

## Knopf „Beantwortet" und Erinnerung an Künstler*innen (30.11.2026)
- **Mail an die Künstler*in** jetzt in Du-Form (Nils Dorn, 30.11.2026), mit Anfrageart, Hinweis „Antworte einfach auf diese E-Mail" und dem Knopf „Beantwortet →". Wortlaut ist weiter Platzhalter.
- **Knopf:** Link mit Merker nur für diese Anfrage (`/api/inquiries/answered`), ohne Anmeldung und ohne Ablauf. Das Öffnen ändert nichts; erst der Klick auf der Zwischenseite (POST) setzt „beantwortet". Wirkt nur bei „weitergeleitet"; bei verkauft, Spam oder „Zur Prüfung" bleibt alles. Im Protokoll steht die Handlung als „Künstler*in".
- **Erinnerung:** Aufgabe `erinnerung-kuenstler`, stündlich 8 bis 20 Uhr: 48 Stunden nach der Weiterleitung, wenn nicht „beantwortet", eine Mail (einmal; Vermerk im Feld „Nachfassen gesendet am"). Ohne Adresse der Künstler*in nichts; die Anfrage wird im Redaktionsbereich überfällig und das Team bekommt seine Sofort-Mail.
- **Sicherheit:** Der Link kann nichts außer „beantwortet" setzen. Wer ihn weiterleitet, kann es für diese eine Anfrage auch. Der Merker ist aus `PAYLOAD_SECRET` abgeleitet; wird das Geheimnis gewechselt, gelten alte Links nicht mehr.
- **Tests:** 10 neue (Du-Form, Link nicht fälschbar, zweiter Klick, Protokoll, fremder Link, andere Stände, Erinnerung einmal, ohne Adresse, Warteschlange).
- **Entschieden (30.11.2026):** Alle werden geduzt, auch Interessent*innen (erst „Sie", am selben Tag zurückgenommen). Umgestellt: Anmelde-Mail, Fehlerseite des Links, Texte in Blatt, Merkliste und Profil. Auf der öffentlichen Seite stehen noch keine weiteren Sie-Texte; neue Texte gleich in Du-Form schreiben.
- **Offen:** Verkaufsabfrage nach etwa vier Wochen; Sammelanfragen. Wird eine Anfrage vom Team auf „weitergeleitet" zurückgesetzt, wäre die Erinnerung schon verbraucht.

## Verkaufsabfrage (30.11.2026)
- **Was geht jetzt:** Aufgabe `verkaufsabfrage`, stündlich 8 bis 20 Uhr. 28 Tage nach der Weiterleitung fragt lart.gallery die Künstler*in einmal, ob aus einer Kaufanfrage ein Verkauf wurde (Vermerk im Feld „Verkaufsabfrage gesendet am", Migration `verkaufsabfrage`). Eine Mail pro Künstler*in mit allen offenen Fällen, in Du-Form, mit den Knöpfen „Verkauft →" und „Nicht verkauft →".
- **Wer:** nur Kaufanfragen, nur zu Werken, die noch „verfügbar" sind, nur Anfragen im Stand „weitergeleitet" oder „beantwortet". Ohne Adresse der Künstler*in passiert nichts und nichts wird vermerkt.
- **Knöpfe:** `/api/inquiries/sale`, Link nur für diese Anfrage und diese Antwort, Zwischenseite, erst der zweite Klick wirkt. „Verkauft": Anfrage und Werk stehen auf verkauft (das Werk bekommt auf der Seite die Kennzeichnung VERKAUFT, der Kaufweg verschwindet). „Nicht verkauft": Anfrage „Abgeschlossen (kein Kauf)", Werk bleibt verfügbar. Ein unverkäufliches Werk wird nie auf verkauft gesetzt. Im Protokoll steht die Handlung als „Künstler*in".
- **Risiko:** Wer den „Verkauft"-Link weiterleitet, kann ein Werk auf verkauft setzen. Das Team oder die Künstler*in kann es zurückstellen. Gleiche Abwägung wie beim Knopf „Beantwortet".
- **Offen:** Mehrere Anfragen zum selben Werk: Wird eines verkauft, bleiben die anderen Anfragen im alten Stand, das Team sieht sie dann im Redaktionsbereich. „Verkaufsabfragen" als eigene Zeile in „Heute zu tun" ist noch nicht gebaut. Mailtext ist Platzhalter. Anrede im Künstlerbereich: Du (bestätigt).
- **Tests:** 10 neue (Zeitpunkt, einmal, Bündelung, Ausschlüsse, Warteschlange, Link-Bindung, beide Knöpfe, unverkäuflich, falscher Link).

## Mailtexte überarbeitet (30.11.2026)
- Anmelde-Mail: Hinweis ergänzt, was bei abgelaufenem Link zu tun ist.
- Anfrage an Künstler*innen: „(Angabe: Sammler*in)" statt „nicht geprüft"; Anfrageart als Satz („möchte das Werk kaufen" usw.); Knopf „Ich habe geantwortet →".
- Erinnerung: „vor etwa zwei Tagen".
- Verkaufsabfrage: Betreff „Wie ist es bei „Titel" ausgegangen?"; „Wenn ihr noch im Gespräch seid" und „trägst du das ein".
- Offen: Die Mails an Künstler*innen zeigen die Rolle der Interessent*innen als Selbstangabe. Das bleibt so, bis entschieden ist, ob das in der Mail stehen darf.

## Künstlerbereich, Schritte 1 und 2 (30.11.2026)
- **Anmeldung:** Auf `/de/kuenstler` gibt es ein Anmeldeformular (E-Mail-Link, ALTCHA, Honeypot) für nicht angemeldete Besucher*innen. Nur bestehende Künstler*innen-Konten bekommen einen Link (kein `register`). Entschieden am 30.11.2026, im Konzept vermerkt.
- **Schritt 1 (Werke sehen, anlegen):** Liste eigener Werke (auch Entwürfe und verborgene), Formular für ein neues Werk. Das Bild geht über die Medien-Schnittstelle; `/api/works/kuenstler/werk` legt das Werk als Einzelwerk an. Regeln in `lib/artistWork.ts`.
- **Schritt 2, erste Scheibe (Bearbeiten):** Titel, Jahr, Bildbeschreibung, Preis (ganze Euro oder „Preis auf Anfrage") und Status (verfügbar, verkauft, unverkäuflich) eines eigenen Werks ändern, mit Live-Vorschau in Handygröße. Speichern sofort live über `/api/works/kuenstler/werk/:id`. Fremde Werke: 404.
- **Schritt 2, zweite Scheibe:** Wandfolge des eigenen Raums ordnen (`/kuenstler/raum`, „nach oben/unten" statt Ziehen, Endpunkt `/api/artists/kuenstler/raum/reihenfolge`). Verlauf der Werke als Liste früherer Fassungen (nur lesen).
- **Demo:** Anmeldung, Werkliste, Anlegen (simuliert), Bearbeiten mit Vorschau und die Wandfolge sind in der Demo nur für Anmeldung, Werkliste, Anlegen und Bearbeiten gezeigt; die Wandfolge fehlt in der Demo.
- **Tests:** Künstlerbereich 18 Tests in `tests/int/artistArea.int.spec.ts` (Anlegen, Bearbeiten, Preis und Status, Wandfolge, Verlauf); gesamte Suite grün.
- **Offen:**
  - Ton und Video im Bearbeiten-Formular.
  - Wandtypen Gruppe, Detail, Text, Medien im Formular (bisher nur Einzelwerk).
  - Englische Bildbeschreibung im Formular (bisher nur deutsche Fassung).
  - Wiederherstellen früherer Fassungen (bisher nur Ansicht).
  - Übersetzung über DeepL: zurückgestellt, braucht vor der Umsetzung eine ausdrückliche Freigabe (Konzept 30.11.2026).
  - Im Browser noch nicht gegen einen laufenden Server mit echtem Upload geprüft.

