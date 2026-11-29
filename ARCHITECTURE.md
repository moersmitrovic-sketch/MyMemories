# Architektur von MyMemories

Dieses Dokument beschreibt die technische Architektur, das Datenbankmodell und die
wichtigsten Designentscheidungen. Es wird mit jeder Phase fortgeschrieben.

## 1. Überblick

MyMemories ist eine **Progressive Web App (PWA)** ohne Server. Sämtliche Daten liegen
lokal im Browser (IndexedDB) des jeweiligen Geräts. Die App wird als statische Dateien
ausgeliefert, per Service Worker vollständig gecacht und funktioniert danach offline.

```
┌──────────────────────────── Browser / iPhone (Safari, Home-Bildschirm) ───────────────────────────┐
│                                                                                                   │
│  UI (React + Tailwind)  ──►  Features (Seiten)  ──►  Services (Logik)  ──►  Repositories (db/)    │
│                                                                              │                    │
│                                                                              ▼                    │
│                                                         PayloadCodec (security/) ── Web Crypto    │
│                                                                              │                    │
│                                                                              ▼                    │
│                                                               IndexedDB via Dexie.js              │
│                                                                                                   │
│  Service Worker (Workbox) ── precacht alle App-Dateien → Offline-Betrieb                          │
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
                      Keine Netzwerkverbindungen zu fremden Servern (CSP: nur 'self')
```

## 2. Technologie-Stack

| Bereich            | Technologie                               | Begründung                                         |
| ------------------ | ----------------------------------------- | -------------------------------------------------- |
| UI                 | React 19, TypeScript (strict)             | Verbreitet, typsicher, langfristig wartbar         |
| Build              | Vite 8 (Rolldown)                         | Schnell, einfache PWA-Integration                  |
| Styling            | Tailwind CSS 4 mit Design-Tokens          | Konsistentes Designsystem, Light/Dark Mode         |
| UI-Komponenten     | Eigene Komponenten im shadcn/ui-Stil      | Volle Kontrolle über den Apple-inspirierten Look, keine Abhängigkeit von einer CLI |
| Icons              | Lucide (tree-shaken)                      | Kostenlos, einheitlicher Stil                      |
| Routing            | React Router 8 (Hash-Routing)             | Läuft auf jedem statischen Host und offline ohne Server-Rewrites |
| Datenbank          | IndexedDB über Dexie 4 + dexie-react-hooks| Versionierte Schemata, Migrationen, Live-Queries   |
| Kryptografie       | Web Crypto API (AES-256-GCM, PBKDF2)      | Im Browser eingebaut, keine Fremdbibliothek        |
| PWA                | vite-plugin-pwa (Workbox, generateSW)     | Precaching, Update-Hinweis                         |
| Tests              | Vitest, Testing Library, fake-indexeddb   | Schnelle Unit- und Integrationstests               |
| Weltkarte (Ph. 5)  | Lokal eingebundene Natural-Earth-/world-atlas-Geometrien (Public Domain / ISC) | Offline, keine Karten-API |

Alle Abhängigkeiten sind kostenlos und Open Source.

## 3. Projektstruktur

```
src/
├── app/                  App-Rahmen: Router, Theme, Fehlerseite, PWA-Update, Version
├── components/
│   ├── layout/           AppShell, TabBar, Schnellzugriff (QuickAdd), Entwicklungshinweis
│   └── ui/               Designsystem: Button, Card, Sheet, ListGroup, Avatar, PhotoImage, …
├── db/
│   ├── database.ts       Dexie-Datenbankklasse
│   ├── migrations.ts     Versionierte Schema-Historie (nur anhängen, nie ändern!)
│   ├── schema.ts         Gespeicherte Datensatzformen (Records)
│   └── repositories/     CRUD je Entität, inkl. Kodierung/Verschlüsselung
├── domain/               Domänentypen (Person, Projekt, Erlebnis, Vorlagen …), Projektsymbole/-farben
├── features/             Fachmodule (je Bereich ein Ordner)
│   ├── dashboard/
│   ├── projects/
│   ├── persons/
│   ├── experiences/      Timeline, Detail, Formular
│   ├── statistics/       (Phase 5)
│   └── settings/
├── components/form/      Formular-Bausteine (Textzeilen, Datum, Länder-, Bild-, Symbol-, Farbauswahl)
├── hooks/                Wiederverwendbare React-Hooks (usePhotoUrl, useGoBack)
├── lib/                  Hilfsfunktionen ohne Fachbezug (Formatierung, Länder, IDs)
├── security/             Kryptografie, Payload-Codec, Passwort-/PIN-Regeln
├── services/             Geschäftslogik: dashboard, projects, persons (Profil, Statistik, Export),
│                         images/photos (Import), fileExport, demo, dataManagement
├── styles/               Globales CSS & Design-Tokens
└── test/                 Test-Setup
```

Abhängigkeitsrichtung: `features → services → db/repositories → security`. UI-Komponenten
greifen nie direkt auf `db.*`-Tabellen zu, sondern ausschließlich über Repositories/Services.

## 4. Datenbankmodell

### 4.1 Grundprinzip: Index-Felder + kodierter Payload

IndexedDB kann nur **unverschlüsselte** Werte indizieren. Deshalb besteht jeder Datensatz aus

- **Klartext-Feldern**, die keine persönlichen Inhalte enthalten: zufällige UUIDs,
  Fremdschlüssel, Zeitstempel, Sortierreihenfolge, Archiv-Flag (0/1), und
- einem **`payload`** mit allen Inhalten (Namen, Notizen, Orte, Daten …).

Der Payload hat das Format

```ts
type EncodedPayload<T> =
  | { enc: 'none'; data: T }                                         // bis Phase 6
  | { enc: 'aes-gcm'; v: 1; iv: Uint8Array; ct: ArrayBuffer };       // ab Phase 6
```

Damit kann die Verschlüsselung in Phase 6 **ohne Schemaänderung** aktiviert werden:
Neue Datensätze werden verschlüsselt geschrieben, bestehende werden einmalig umkodiert.
Beide Formate sind jederzeit lesbar. Die AAD (Additional Authenticated Data)
`mymemories:<tabelle>:<id>` bindet jeden Chiffretext an seinen Datensatz.

Konsequenz: Suchen, Filtern und Sortieren nach Inhalten erfolgt **im Speicher nach dem
Entschlüsseln**. Für eine private Sammlung (einige tausend Datensätze) ist das performant.

### 4.2 Tabellen (Schema-Version 1)

| Tabelle             | Index-Felder (Klartext)                                  | Payload / Inhalt                                    |
| ------------------- | -------------------------------------------------------- | --------------------------------------------------- |
| `projects`          | `id`, `sortOrder`, `archived` (0/1), `createdAt`, `updatedAt` | Name, Beschreibung, Symbol, Farbe, Titelbild-ID  |
| `persons`           | `id`, `createdAt`, `updatedAt`                           | Stammdaten, Notizen, Profilbild-ID, Einwilligungsstatus |
| `memberships`       | `id`, `personId`, `projectId`, `&[personId+projectId]`   | Projektspezifische Werte (Zusatzfelder, Notizen)   |
| `experiences`       | `id`, `projectId`, `createdAt`, `updatedAt`              | Titel, Datum, Uhrzeit, Ort, Beschreibung, Bewertung, Zusatzfelder, Bildreihenfolge |
| `experiencePersons` | `id`, `experienceId`, `personId`, `&[experienceId+personId]` | – (reine Verknüpfung n:m)                        |
| `templates`         | `id`, `projectId`, `&[projectId+kind]`                   | Felddefinitionen (`kind` = `person` / `experience`) |
| `photos`            | `id`, `[ownerType+ownerId]`, `createdAt`                 | Metadaten (Typ, Größe, Bildunterschrift) + Vorschaubild |
| `photoBlobs`        | `id`                                                     | Originalbild (getrennt, damit Listen es nie laden)  |
| `meta`              | `key`                                                    | Einstellungen, Sicherheitsparameter, Buchhaltung – **nie persönliche Inhalte** |

### 4.3 Beziehungen

```
Project 1 ──< Membership >── 1 Person          (Person in mehreren Projekten, Stammdaten nur einmal)
Project 1 ──< Experience                       (optional: projectId = null)
Experience 1 ──< ExperiencePerson >── 1 Person (Erlebnis mit mehreren Personen)
Project 1 ──< Template (person | experience)
Person / Experience / Project 1 ──< Photo 1 ── 1 PhotoBlob
```

- **Projektspezifische Daten** einer Person liegen in `memberships.payload.customValues`
  und sind damit pro Projekt getrennt.
- **Zusatzfeld-Werte** werden über die unveränderliche `FieldDefinition.id` referenziert –
  Umbenennen eines Feldes verändert keine Daten.
- **Löschregeln:** Person löschen → Mitgliedschaften, Erlebnis-Verknüpfungen und Fotos der Person
  werden entfernt. Projekt löschen → Mitgliedschaften, Vorlagen, Titelbild werden entfernt;
  Personen bleiben erhalten, Erlebnisse verlieren nur die Projektzuordnung.

### 4.4 Vorlagen und Datenerhalt

Felddefinition:

```ts
interface FieldDefinition {
  id: string; label: string; description: string;
  type: 'shortText' | 'longText' | 'number' | 'date' | 'dateTime' | 'singleSelect' | 'multiSelect'
      | 'boolean' | 'phone' | 'email' | 'url' | 'rating' | 'country' | 'place';
  required: boolean; defaultValue: FieldValue;
  options: { id: string; label: string; archived?: boolean }[];
  sortOrder: number; archived: boolean;
}
```

Entfernte Felder und Auswahloptionen werden **archiviert, nie physisch gelöscht**
(`saveTemplateFields` erzwingt das). Gespeicherte Werte bleiben lesbar und können
wiederhergestellt werden.

### 4.5 Migrationen

`src/db/migrations.ts` enthält die vollständige Schema-Historie. Regeln:

1. Veröffentlichte Versionen werden **nie** geändert oder gelöscht.
2. Änderungen = neue Version mit vollständiger `stores`-Definition und optionaler
   `upgrade`-Funktion, die vorhandene Daten transformiert.
3. Jede Migration erhält einen Test in `src/db/database.test.ts`.
4. Das Backup-Format (Phase 6) trägt eine eigene Versionsnummer und die Schema-Version,
   damit ältere Backups nach dem Import migriert werden können.

### 4.6 Fotos

- Speicherung als `ArrayBuffer` (robuster als `Blob` in Safari-IndexedDB).
- Vorschaubild (`photos.thumbnail`) und Original (`photoBlobs`) getrennt.
- Anzeige über temporäre Object-URLs (`usePhotoUrl`), die beim Unmount freigegeben werden.
- Import (`src/services/images.ts`, `photos.ts`) über `<input type="file" accept="image/*" multiple>`
  → iOS zeigt die Fotomediathek. Dekodierung per `createImageBitmap` (EXIF-Ausrichtung wird
  angewendet), Neu-Kodierung als JPEG per Canvas – dadurch werden **alle Metadaten (EXIF, GPS)
  entfernt**. Verkleinerung auf max. 2048 px (Einstellung, Obergrenze 4096 px), Vorschaubild 480 px.
  SVG und Nicht-Bilder werden abgelehnt. Fotos werden nacheinander verarbeitet (Speicherschonung).
- Ein ersetztes Profilbild bleibt in der Galerie der Person; gelöscht wird nur auf ausdrücklichen Wunsch.
  Ein ersetztes Projekt-Titelbild wird gelöscht (es gehört ausschließlich zum Projekt).

## 5. Länder

- Grundlage: ISO 3166-1 alpha-2 (249 Codes) + `XK` (Kosovo, benutzerdefinierter Code) = 250 Einträge.
- Deutsche Namen offline über `Intl.DisplayNames`, Flaggen über Unicode-Regional-Indicator.
- Kategorien (`src/lib/countries.ts`):
  - `sovereign` – 193 UN-Mitgliedstaaten + 2 Beobachterstaaten (Vatikanstadt, Palästina) = **195**
  - `partially-recognized` – Taiwan, Kosovo
  - `territory` – abhängige Gebiete (z. B. Puerto Rico, Grönland, Hongkong)
- **Länder-Challenge:** Der Fortschritt wird transparent gegen die gewählte Bezugsgröße berechnet:
  standardmäßig **195 Staaten**, wahlweise alle **250 Codes** (Einstellung `challengeBasis`).
  Vertretene Gebiete außerhalb der Bezugsgröße werden angezeigt, aber als „zählt nicht“ markiert.
  Grundlage ist ausschließlich das freiwillig eingetragene Land einer Person.

## 6. UI- und Designsystem

- Apple-inspiriert: große Titel (34 pt), gruppierte Listen, Bottom Sheets, Systemschrift (SF Pro auf iOS).
- Design-Tokens als CSS-Variablen (`src/styles/index.css`): `bg`, `surface`, `text`, `muted`,
  `separator`, `fill`, `accent` … mit automatischem Light/Dark-Wechsel.
- Ein einziger Akzent (Blau) + Gold für die Länder-Challenge; Projekte haben gedämpfte Eigenfarben.
- Safe Areas: `viewport-fit=cover`, Utilities `pt-safe`, `pb-safe`, `px-safe`.
- Animationen dezent (`fade-up`, `sheet-up`), respektieren `prefers-reduced-motion`.
- Theme-Präferenz (nicht sensibel) in `localStorage`, damit sie vor dem ersten Rendern greift.

## 7. Navigation

Hash-Routing (`/#/…`), deutsche Pfade:

| Pfad                          | Inhalt                                  | Status   |
| ----------------------------- | --------------------------------------- | -------- |
| `/`                           | Übersicht (Dashboard)                   | Phase 1 ✅ |
| `/projekte`, `/projekte/neu`, `/projekte/:id`, `/projekte/:id/bearbeiten` | Projekte | Phase 2 ✅ |
| `/personen`, `/personen/neu`, `/personen/:id?bereich=…`, `/personen/:id/bearbeiten` | Personen & Profil | Phase 2 ✅ |
| `/erlebnisse`, `/erlebnisse/neu?person=…&projekt=…`, `/erlebnisse/:id`, `/erlebnisse/:id/bearbeiten` | Timeline & Erlebnisse | Phase 3 ✅ |
| `/projekte/:id/vorlagen?art=person|erlebnis`, `/projekte/:id/vorlagen/:art/:feldId` | Vorlageneditor | Phase 4 ✅ |
| `/suche?q=…`                  | Globale Suche                           | Phase 4 ✅ |
| `/statistiken`                | Statistiken & Länder-Challenge          | Phase 5  |
| `/einstellungen` (+ `/datenbank`, `/installation`, `/datenschutz`) | Einstellungen | Phase 1 ✅ |

## 8. Sicherheit

Siehe [SECURITY.md](./SECURITY.md). Kurzfassung: AES-256-GCM über Web Crypto, PBKDF2-SHA-256
(600 000 Iterationen), zufälliger Datenschlüssel (DEK), der mit einem aus PIN/Passwort
abgeleiteten Schlüssel verpackt wird; strenge CSP ohne externe Ursprünge.

## 9. Offline & PWA

- `vite-plugin-pwa` (generateSW) precacht alle Build-Dateien.
- Updates werden nicht still eingespielt; ein Hinweis „Neue Version verfügbar“ erscheint.
- `navigator.storage.persist()` wird beim Start angefragt (Best Effort).
- Hosting: beliebiger kostenloser statischer HTTPS-Host (z. B. GitHub Pages), `BASE_PATH`
  steuert den Unterpfad. Details in README.md.

## 10. Erweiterbarkeit

- Neues Fachmodul = neuer Ordner unter `src/features/` + Route in `src/app/router.tsx`.
- Neue Entität = Record-Typ in `schema.ts`, neue Schema-Version in `migrations.ts`, Repository.
- Statistiken (Phase 5) werden als registrierbare „Auswertungen“ (`id`, Titel, Berechnung,
  Diagrammtyp) umgesetzt, damit weitere Auswertungen ohne Umbau ergänzt werden können.

## 11. Phase 2 – Ergänzungen

- **Profil-Loader** (`loadPersonProfile`) und **Projekt-Loader** (`loadProjectDetail`) lesen alle
  benötigten Datensätze zuerst aus Dexie und entschlüsseln danach – damit funktionieren sie als
  `useLiveQuery` und aktualisieren sich bei jeder Änderung automatisch.
- **Personenstatistik** ist eine reine Funktion (`buildPersonStats`) und damit testbar und in
  Phase 5 wiederverwendbar.
- **Mitgliedschaften** werden mit `setPersonProjects` synchronisiert: bestehende Zuordnungen samt
  projektspezifischer Daten bleiben erhalten, nur ab-/neu gewählte Projekte ändern sich.
- **Export einer Person** (`buildPersonExport`): versioniertes JSON
  (`format: "mymemories.person-export"`, `version: 1`) mit Stammdaten, Projektzuordnungen inkl.
  Notizen, gemeinsamen Erlebnissen (andere Personen nur als Anzahl, nicht namentlich) und Fotos
  (Base64). Bereitstellung über den iOS-Teilen-Dialog bzw. Download (`saveFile`).
- **Navigation:** Unterseiten nutzen eine sticky, transluzente `NavBar`; der Profilbereich steht in
  der URL (`?bereich=fotos`), sodass Zurück-Navigation und Neuladen den Bereich erhalten.

## 12. Phase 3 – Ergänzungen

- **Service `src/services/experiences.ts`:** `loadExperienceIndex` (Timeline), `loadExperienceDetail`,
  `saveExperience` (Daten, Personen, Projekt, neue/entfernte Fotos in einem Schritt),
  Foto-Operationen (`addExperiencePhotos`, `moveExperiencePhoto`, `removeExperiencePhoto`).
- **Fotoreihenfolge:** `ExperienceData.photoIds` (im verschlüsselten Payload) bestimmt die Reihenfolge;
  der erste Eintrag ist das Titelbild. `orderPhotos` hängt Fotos, die (z. B. nach einem Abbruch)
  nicht in der Liste stehen, robust hinten an – es geht kein Foto verloren.
- **Bildunterschriften** liegen im verschlüsselbaren Foto-Payload (`PhotoMeta.caption`).
- **Suche/Filter/Gruppierung** sind reine Funktionen (`filterExperiences`, `groupByMonth`,
  `availableYears`) und laufen nach dem Entschlüsseln im Speicher; Phase 4 erweitert sie um
  Zusatzfelder und die globale Suche.
- **Neue UI-Bausteine:** `StarRating`, `Switch`, `PersonPickerSheet`, `OptionPickerSheet`,
  `PhotoDraftGrid`, `TimelineCard`; `DateRow` unterstützt jetzt auch Uhrzeiten.

## 13. Phase 4 – Vorlagen, Zusatzfelder & Suche

- **Feldlogik** (`src/domain/fields.ts`, rein funktional): Typ-Metadaten, Standardwerte,
  Validierung je Typ, deutsche Formatierung (Optionen → Beschriftung, Länder → Name),
  Suchtext und Filtervergleich. Zahlen werden deutsch oder international eingegeben („21,1“).
- **Wertablage:** Personenfelder liegen projektspezifisch in `memberships.payload.customValues`,
  Erlebnisfelder in `experiences.payload.customValues` – immer verschlüsselbar, immer über die
  unveränderliche `FieldDefinition.id` referenziert.
- **Datenerhalt:** Speichern führt neue Werte mit vorhandenen zusammen (Werte archivierter Felder oder
  anderer Projekte bleiben erhalten). Der Feldtyp ist nach dem Anlegen fest. Bereits gespeicherte
  Optionen werden archiviert, neu angelegte, noch nie gespeicherte Optionen dürfen entfallen.
- **Formular-Bausteine:** `CustomFieldInput`/`CustomFieldsSection` rendern alle 14 Typen,
  `CustomFieldValues` zeigt Werte inkl. archivierter Felder an.
- **Suche** (`src/services/search.ts`): `searchAll` prüft je Datensatz benannte Abschnitte
  (Name, Notizen, Zusatzfeld-Namen …); alle Suchbegriffe müssen vorkommen (UND), akzentunabhängig.
  Treffer im Hauptabschnitt (Name/Titel) werden höher gewichtet. `filterPersons`,
  `filterProjectPersons`/`filterProjectExperiences` kombinieren Suche, Filter und Sortierung.
- Die Suche läuft vollständig im Speicher nach dem Entschlüsseln – es gibt bewusst keinen
  unverschlüsselten Suchindex in IndexedDB.

## 14. Phase 5 – Statistiken & Weltkarte

- **Statistik-Registry:** `StatDefinition { id, title, scopes, compute(ctx) }` liefert ein
  `StatResult` (`kpis` | `bars` | `columns` | `summary` | `empty`). `StatCard` rendert jeden Typ
  inkl. Tabellenansicht. Neue Auswertung = neuer Eintrag in `STATISTICS`, keine UI-Änderung.
  Zusatzfeld-Statistiken entstehen automatisch aus den Vorlagen (`computeFieldStatistics`).
- **Kontext:** `buildStatsContext(data, projectId)` schneidet Personen (über Mitgliedschaften),
  Erlebnisse und Vorlagen auf ein Projekt zu; alle Berechnungen sind reine Funktionen.
- **Diagramme:** eigene SVG-Komponenten statt Chart-Bibliothek (kleines Bundle, volle Kontrolle):
  eine Serie in der Akzentfarbe (Kontrast in Hell/Dunkel geprüft), max. 24 px breite Säulen mit
  4 px Rundung, Haarlinien-Raster, nur das Maximum direkt beschriftet, Tooltip per Tippen.
- **Weltkarte:** `scripts/build-world-map.mjs` projiziert einmalig (Entwicklungszeit) die
  Natural-Earth-1:50m-Geometrie (`world-atlas`, Public Domain) mit Equal-Earth-Projektion zu
  SVG-Pfaden je ISO-Code (`src/data/world-map.json`, ~130 KB gzip). Antarktis wird nicht
  gezeichnet; umstrittene Gebiete ohne Code werden neutral gefüllt; 63 Kleinststaaten erhalten
  Markierungspunkte. Einzig Tuvalu fehlt in der Geometrie (zählt in den Listen trotzdem).
  Die Datei wird per dynamischem Import als eigener Chunk geladen und vom Service Worker precacht.
- **Entwicklungsabhängigkeiten** (nur für das Generator-Skript, nicht im App-Bundle):
  `world-atlas` (ISC), `topojson-client` (ISC), `topojson-simplify` (ISC), `d3-geo` (ISC),
  `i18n-iso-countries` (MIT, numerische → Alpha-2-Codes).

## 15. Phase 6 – Sicherheit & Backup

- **`src/security/vault.ts`:** Sicherheitskonfiguration (`meta.security`), Einrichtung, Entsperren,
  Sperren, PIN/Passwort ändern. Zustand (`loading | unprotected | locked | unlocked`) als externer
  Store, in React über `useVault()` (useSyncExternalStore).
- **`AppGate`:** rendert den Router nur im Zustand `unprotected` oder `unlocked`, sonst den
  `LockScreen`. Gesperrt wird per `lockApp()` (Schlüssel verwerfen + Seite neu laden).
- **`useAutoLock` / `usePrivacyShield`:** Inaktivitäts-Timer, Prüfung bei Rückkehr aus dem
  Hintergrund, Unschärfe bei verdeckter App.
- **`src/db/reencrypt.ts`:** verschlüsselt alle Payloads/Binärdaten tabellenweise in kleinen Blöcken
  (Krypto außerhalb, kurze Schreibtransaktionen); `countUnencrypted()` für Tests und Diagnose.
- **`src/services/backup.ts`:** Archiv (JSON + Binärteil) → AES-GCM mit Header als AAD. Restore
  verschlüsselt mit dem Geräteschlüssel neu und ersetzt alle Tabellen in einer Transaktion;
  geräteeigene Meta-Einträge (Sicherheit, Fehlversuche) bleiben erhalten.
- Im Testmodus (`import.meta.env.MODE === 'test'`) nutzt PBKDF2 1 000 statt 600 000 Iterationen,
  damit die Tests schnell bleiben; Produktions-Builds verwenden immer den vollen Wert.

## 16. Phase 7 – Auslieferung & Qualität

- **Hosting:** `.github/workflows/pages.yml` baut mit `BASE_PATH=/<Repository>/` und veröffentlicht
  `dist/` über GitHub Pages. Hash-Routing und relative Manifest-/Icon-Pfade funktionieren ohne
  Server-Konfiguration; der Service Worker liegt im Unterpfad und precacht nur App-Dateien
  (Startbildschirme ausgenommen).
- **iOS:** Startbildschirme (`public/splash/`, erzeugt mit `scripts/generate-splash.cjs`),
  `touch-action: manipulation`, Safe Areas.
- **Performance:** `PhotoImage` entschlüsselt Fotos erst, wenn sie in Sichtnähe kommen
  (`useInView`, IntersectionObserver, 300 px Vorlauf).
- **Robustheit:** Startfehlerseite, falls IndexedDB nicht verfügbar ist (z. B. privater Modus);
  kein Start innerhalb fremder Rahmen.
- **E2E-Tests:** `e2e/` mit Playwright gegen den Produktions-Build unter `/MyMemories/`
  (iPhone-15-Pro-Viewport, optional WebKit mit `E2E_WEBKIT=1`), inkl. axe-Prüfung (WCAG 2.1 A/AA)
  in Hell und Dunkel. Entwicklungsabhängigkeiten: `@playwright/test`, `playwright-core` (Apache-2.0),
  `@axe-core/playwright` (MPL-2.0) – nur für Tests, nicht im App-Bundle.
- **Farbkontraste:** `--muted` #636366, `--accent` #0057cc / `--accent-solid` für gefüllte Flächen,
  `--danger` #c62828 (hell) – alle Texte ≥ 4,5 : 1.

## 17. Version 1.1 – vereinfachtes Personenmodell

- **Felder:** ein Feld `name` statt Vor-/Nachname; `age` + `ageRecordedOn` statt Geburtstag
  (das angezeigte Alter wird ab dem Erfassungsdatum jährlich fortgeschrieben, `currentAge()`);
  Herkunft & Kontakt nur noch Land und Telefon. Spitzname, Kennenlernen, Notizen, Einwilligung,
  Projekte und Zusatzfelder bleiben.
- **Migration beim Lesen** (`src/domain/person.ts → normalizePersonData`): Personen-Payloads können
  verschlüsselt sein, daher wandelt nicht ein Dexie-Upgrade, sondern jeder Lesezugriff alte
  Datensätze um. Vor-/Nachname → `name`; Geburtstag → Alter 0 am Geburtstag (ergibt jedes Jahr das
  exakte Alter); Wohnort, E-Mail, Vor-/Nachname und Geburtstag bleiben unverändert unter `legacy`
  erhalten, erscheinen im Profil unter „Frühere Angaben“ und im Export. Beim nächsten Speichern
  wird das neue Format geschrieben. Kein Wert geht verloren.
- **Fotos im Formular:** `OrderedPhotoPicker` nimmt mehrere Fotos auf einmal an; das erste ist das
  Profilbild, Antippen eines anderen macht es zum Profilbild. Neue Dateien werden erst beim
  Speichern importiert (EXIF/GPS-Entfernung), entfernte gespeicherte Fotos dann gelöscht.
- **Export einer Person:** Formatversion 2 (`name`, `age`, `currentAge`, `legacy`).
