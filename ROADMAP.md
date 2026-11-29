# Roadmap

Status: ✅ erledigt · 🔜 nächste Phase · ⏳ geplant

## Phase 1 – Fundament ✅

- ✅ Machbarkeitsanalyse und Architektur (ARCHITECTURE.md)
- ✅ Projektstruktur: React 19, TypeScript strict, Vite 8, Tailwind 4, Dexie 4, React Router 8, PWA-Plugin
- ✅ Datenbankmodell inkl. Personen, Projekte, Mitgliedschaften, Erlebnisse, Vorlagen, Fotos, Meta
- ✅ Versionierte Migrationen (`src/db/migrations.ts`) und Tests
- ✅ Verschlüsselungsfähiges Speicherformat (Payload-Codec, AES-256-GCM, PBKDF2) inkl. Tests
- ✅ Repositories (CRUD, Löschregeln, Vorlagen-Archivierung statt Löschung)
- ✅ Designsystem (Tokens, Light/Dark, Safe Areas, Komponenten im shadcn/ui-Stil)
- ✅ Navigation mit unterer Tab-Leiste (Übersicht, Projekte, Personen, Statistiken, Einstellungen)
- ✅ Dashboard: Kennzahlen, Länder-Challenge-Kachel, Projektkacheln mit Titelbildern,
  neueste Erlebnisse, zuletzt bearbeitete Personen, Schnellzugriff
- ✅ Einstellungen: Design, Speicher, Datenbankinfo, Version, Installationsanleitung,
  Datenschutzinfo, Demo-Daten, „Sämtliche Daten löschen“
- ✅ Synthetische Demo-Daten (gezielt entfernbar)
- ✅ PWA-Grundgerüst (Manifest, Icons, Service Worker, Update-Hinweis), strenge CSP
- ✅ CI-Workflow (Typecheck, Lint, Tests, Build)

## Phase 2 – Projekte & Personen ✅

- ✅ Projekt erstellen/bearbeiten (Name, Beschreibung, Symbol, Farbe, Titelbild mit Live-Vorschau)
- ✅ Sortieren (Sortiermodus mit Auf/Ab – zuverlässiger als Drag & Drop auf dem iPhone),
  archivieren/wiederherstellen, löschen mit Sicherheitsabfrage
- ✅ Projektdetail mit Kennzahlen, Personen- und Erlebnisübersicht, „Person hinzufügen“ mit Vorauswahl
- ✅ Personen anlegen/bearbeiten mit allen Standardfeldern (optional), durchsuchbarer Länderauswahl,
  Einwilligungsstatus, Validierung
- ✅ Zuordnung zu mehreren Projekten (Stammdaten nur einmal), projektspezifische Notizen
- ✅ Personenprofil mit 7 Bereichen: Übersicht, Stammdaten, Erlebnisse (nach Jahren), Fotogalerie,
  Projekte, Notizen (inline bearbeitbar), Statistiken (Bekanntschaftsdauer, Alter, nächster Geburtstag,
  Erlebnisse pro Jahr, häufig gemeinsam dabei)
- ✅ Fotoimport aus der Mediathek (einzeln/mehrere), Neu-Kodierung ohne EXIF/GPS, Vorschaubilder,
  optionale Verkleinerung, Vollbildansicht mit Wischgesten, Profilbild festlegen, Fotos löschen
- ✅ Export aller Daten einer Person (JSON inkl. Fotos) über „In Dateien sichern“, vollständiges Löschen
- ✅ Personenübersicht mit Schnellfilter (Name, Ort, Land), Ansicht Liste/Galerie wird gemerkt
- ✅ Formular-Bausteine (Textzeilen, Datum, Auswahl-Sheets, Chips, Bild-, Symbol- und Farbauswahl)

## Phase 3 – Erlebnisse, Timeline & Fotos ✅

- ✅ Erlebnisse erstellen/bearbeiten/löschen: Titel, Datum, optionale Uhrzeit, Ort, Land,
  Beschreibung, mehrere Personen (durchsuchbare Auswahl), Projekt, Bewertung (1–5 Sterne)
- ✅ Vorauswahl aus Personenprofil (`?person=`) und Projekt (`?projekt=`), Schnellzugriff im Dashboard
- ✅ Chronologische Timeline, gruppiert nach Monat (fixierte Monatsüberschriften), bildstarke Karten
- ✅ Suche (Titel, Ort, Land, Beschreibung, Personen, Projekt) und kombinierbare Filter
  (Projekt, Person, Jahr, Mindestbewertung, nur mit Fotos), Sortierung neueste/älteste zuerst
- ✅ Erlebnis-Detailseite mit Titelbild, Personen, Projekt, Fotogalerie
- ✅ Fotos je Erlebnis: Mehrfachimport, Reihenfolge (erstes Foto = Titelbild, „Als Titelbild“),
  Bildunterschriften, Vollbildansicht, Löschen mit Bestätigung
- ✅ Gemeinsame Erlebnisse im Personenprofil (nach Jahren) mit „Erlebnis hinzufügen“
- ✅ Einstellungen: Fotos verkleinern (1600/2048/3072 px), Qualität, Metadaten entfernen
- ✅ Synthetische Demo-Erlebnisse mit generierten Bildern und Ländern

## Phase 4 – Vorlagen, Suche & Filter ✅

- ✅ Vorlageneditor je Projekt mit zwei unabhängigen Vorlagen (Personenprofil, Erlebnis)
- ✅ Alle 14 Feldtypen: Kurztext, Langtext, Zahl, Datum, Datum & Uhrzeit, Einfach-/Mehrfachauswahl,
  Ja/Nein, Telefon, E-Mail, Website, Bewertung, Land, Ort
- ✅ Name, Beschreibung (als Hinweis im Formular), Pflichtfeld, Standardwert, Auswahloptionen;
  Felder umsortieren; Validierung (eindeutige Namen und Optionen)
- ✅ Datenerhalt: Feldtyp ist nach dem Anlegen fest; Felder und gespeicherte Optionen werden
  archiviert statt gelöscht und lassen sich wiederherstellen; Werte archivierter Felder bleiben sichtbar
- ✅ Dynamische Formulare: projektspezifische Personenfelder je zugeordnetem Projekt,
  Erlebnisfelder je Projekt; Standardwerte, Pflichtfeldprüfung; Anzeige in Profil und Erlebnis-Detail
- ✅ Globale Suche (`/suche`) über Namen, Spitznamen, Länder, Orte, Projekte, Erlebnisse, Notizen,
  Projektnotizen und Zusatzfelder (inkl. archivierter) mit „Treffer in …“ und Relevanz-Sortierung
- ✅ Personen: kombinierbare Filter (Projekt, Land, Einwilligung) und 4 Sortierungen
- ✅ Projekte: Suche im Projekt, Filter nach Auswahl- und Ja/Nein-Zusatzfeldern, Sortierung
- ✅ Demo-Projekte mit Beispiel-Vorlagen und synthetischen Werten

## Phase 5 – Statistiken & Länder-Challenge ✅

- ✅ Erweiterbare Statistik-Registry (`src/services/statistics/registry.ts`): eine Auswertung =
  reine Funktion + Ergebnistyp (Kennzahlen, Balken, Säulen, Zusammenfassung); Darstellung generisch
- ✅ Global und je Projekt (Projektauswahl, auch direkt aus der Projektseite)
- ✅ Auf einen Blick, Erlebnisse im Zeitverlauf (12 Monate/Jahre), neue Personen pro Zeitraum,
  Personen nach Ländern, häufigste gemeinsame Erlebnisse, Bewertungen, Personen je Projekt
- ✅ Automatische Auswertung von Zusatzfeldern: Verteilung von Auswahl-, Ja/Nein-, Bewertungs- und
  Länderfeldern; Anzahl/Summe/Durchschnitt/Median/Min/Max für Zahlenfelder
- ✅ Diagramme als schlanke, eigene SVG-Komponenten (eine Farbe, Werte direkt beschriftet,
  Tooltip beim Antippen, Tabellenansicht für Barrierefreiheit)
- ✅ Länder-Challenge: Prozent, Anzahl, Fortschrittsring und -balken, interaktive Offline-Weltkarte
  (Zoom per Pinch/Buttons, Verschieben, Antippen → Personen aus dem Land), Markierungen für Kleinststaaten,
  Listen vertretener und fehlender Länder mit Suche, wählbare Bezugsgröße (195 Staaten / 250 Gebiete)

## Phase 6 – Sicherheit & Backup ✅

- ✅ Einrichtungsassistent: PIN (6–12 Ziffern) + Passwort (≥ 12 Zeichen, Stärkeanzeige) oder
  „Hoher Schutz“ (nur Passwort); Bestätigung, dass ohne Zugangsdaten keine Wiederherstellung möglich ist
- ✅ AES-256-GCM-Verschlüsselung aller Inhalte inkl. Fotos; zufälliger Datenschlüssel, doppelt verpackt
  (PIN/Passwort, PBKDF2 600 000); bestehende Daten werden migriert (fortsetzbar)
- ✅ Sperrbildschirm mit PIN-Tastenfeld und Passwort-Alternative; App startet immer gesperrt
- ✅ Automatische Sperre (1–60 Minuten oder nur manuell, auch nach Hintergrund), „Jetzt sperren“,
  Unschärfe im App-Umschalter
- ✅ Fehlversuchsschutz mit steigenden Wartezeiten, PIN-Sperre nach 10 Fehlversuchen
- ✅ PIN ändern/entfernen/einrichten, Passwort ändern (jeweils mit Passwortbestätigung)
- ✅ Verschlüsseltes Voll-Backup (`.mymemories`) mit eigenem Passwort, Versionierung, SHA-256 und
  GCM-Integritätsprüfung, Speichern über „In Dateien sichern“, Anzeige des letzten Backups,
  Erinnerung im Dashboard nach 30 Tagen (ohne Benachrichtigung)
- ✅ Wiederherstellung mit Prüfung, Inhaltsvorschau, Bestätigung „ERSETZEN“ und atomarem Ersetzen
- ✅ Entwicklungshinweis ersetzt durch Warnhinweis bei ungeschützten Daten

## Phase 7 – PWA, Offline & Feinschliff ✅

- ✅ Kostenloses Hosting über GitHub Pages: Workflow `.github/workflows/pages.yml`
  (Tests → Build unter `/<Repository>/` → Veröffentlichung), nur Programmcode, nie Nutzerdaten
- ✅ Offline-Betrieb unter dem Pages-Unterpfad geprüft (Service Worker, Manifest, Hash-Routing),
  Update-Hinweis statt stiller Aktualisierung
- ✅ iOS-Startbildschirme für 10 iPhone-Größen, kein Doppeltipp-Zoom, Safe Areas
- ✅ Fotos werden erst entschlüsselt, wenn sie (fast) sichtbar sind – große Sammlungen bleiben flüssig
- ✅ Schutz gegen Einbetten in fremde Seiten (Clickjacking), verständliche Startfehlerseite
- ✅ Barrierefreiheit: automatische WCAG-2.1-A/AA-Prüfung (axe) aller Hauptansichten in Hell und
  Dunkel; Kontraste von Grau, Akzent und Rot angepasst
- ✅ End-to-End-Tests mit Playwright (Erststart, Verschlüsselung & Sperre, Offline, Backup-Zyklus,
  Clickjacking, Barrierefreiheit), auch in der CI
- ✅ Abschließende Sicherheitsprüfung (siehe SECURITY.md → Abschlussprüfung)

## Version 1.1 – Personen vereinfacht ✅

- ✅ Ein Namensfeld statt Vor- und Nachname
- ✅ Alter statt Geburtstag (wird jährlich automatisch fortgeschrieben)
- ✅ Herkunft & Kontakt: nur Land und Telefon
- ✅ Mehrere Fotos direkt beim Anlegen/Bearbeiten, erstes Foto = Profilbild
- ✅ Bestehende Personen werden automatisch umgewandelt, alte Angaben bleiben als „Frühere Angaben“ erhalten

## Ideen für später

- Argon2id über WASM, Jahresrückblick, Geburtstagsübersicht (ohne Benachrichtigungen),
  Import aus vCard, Druck-/PDF-Export eines Profils, mehrere Sprachen
