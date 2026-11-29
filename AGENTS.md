# AGENTS.md – Entwicklungsregeln für MyMemories

Verbindliche Regeln für alle Menschen und KI-Agenten, die an diesem Repository arbeiten.
Lies zusätzlich ARCHITECTURE.md und SECURITY.md, bevor du Änderungen vornimmst.

## 1. Produktgrundsätze (nicht verhandelbar)

- **Alles lokal.** Keine Server, keine Cloud-Synchronisation, keine Registrierung.
- **Keine Kosten.** Keine kostenpflichtigen APIs, Dienste, Abos oder Deployments.
- **Kein Tracking**, keine Analytics, keine Werbung, keine Push-Benachrichtigungen, keine Erinnerungen.
- **Keine externen Ressourcen zur Laufzeit** (keine CDNs, Webfonts, Karten-Tiles). Die CSP in
  `vite.config.ts` erlaubt nur `'self'` – sie darf nicht gelockert werden.
- **Oberfläche auf Deutsch**, Quellcode, Bezeichner, Commits und Code-Kommentare auf Englisch.
  Dokumentation für den Nutzer (README, ARCHITECTURE, SECURITY, ROADMAP, AGENTS) auf Deutsch.

## 2. Daten & Datenerhalt

- Vorhandene Nutzerdaten dürfen durch Updates **niemals** verloren gehen.
- `src/db/migrations.ts`: Veröffentlichte Versionen nie ändern oder löschen; neue Version
  anhängen, `upgrade`-Funktion schreiben, Migrationstest ergänzen.
- Persönliche Inhalte gehören **immer** in den `payload` (über `getCodec().encode`) –
  nie in Index-Felder, nie in `meta`, nie in `localStorage` (nur UI-Präferenzen erlaubt), nie in Logs.
- Datenbankzugriffe nur über Repositories (`src/db/repositories`) bzw. Services.
- In `liveQuery`/`useLiveQuery`: erst alle Dexie-Lesezugriffe, danach entschlüsseln.
- Innerhalb von Dexie-Transaktionen keine Web-Crypto- oder andere Fremd-Promises abwarten –
  vorher kodieren, dann schreiben.
- Vorlagenfelder und Auswahloptionen werden archiviert, nie physisch gelöscht.
- Löschfunktionen müssen alle abhängigen Daten (Verknüpfungen, Fotos) mit entfernen
  und durch Tests abgedeckt sein.
- Zerstörerische Aktionen erfordern eine Bestätigung (`ConfirmSheet`).

## 3. Sicherheit

- Ausschließlich Web Crypto API; keine selbstgebaute Kryptografie.
- PIN/Passwort/Schlüssel nie im Klartext speichern oder loggen.
- `console.error` nur mit Fehlertypen, nie mit Inhalten. `console.log` ist verboten (ESLint).
- Keine `dangerouslySetInnerHTML`, kein `eval`, keine dynamisch geladenen Fremdskripte.
- Vom Nutzer importierte Bilder nur als Rasterbilder neu kodieren (keine SVG-Uploads).
- Echte Daten erst nach Einrichtung des Schutzes; den Warnhinweis für ungeschützte Daten
  (`SecurityBanner`) nicht entfernen. Tests und Demo-Daten bleiben synthetisch.
- Neue Tabellen oder Felder mit Inhalten müssen in `src/db/reencrypt.ts` und im Backup
  (`src/services/backup.ts`) berücksichtigt werden – inklusive Test.
- Ein Lock muss alle entschlüsselten Daten verwerfen (Seite neu laden); keine Inhalte in Caches
  außerhalb der Datenbank (Service Worker cacht nur App-Dateien).

## 4. Repository-Hygiene

- Niemals echte Personendaten, Fotos, Backups, Schlüssel, Tokens oder `.env`-Dateien committen.
- Testdaten sind synthetisch (erfundene Namen, `example.com`, generierte Bilder).
- Entwicklung auf Feature-Branches; kleine, nachvollziehbare Commits im Format
  `type(scope): summary` (z. B. `feat(persons): add profile form`).
- Neue Abhängigkeiten nur, wenn kostenlos, Open Source, gepflegt und wirklich nötig;
  in ARCHITECTURE.md begründen.

## 5. Qualität

Vor jedem Commit müssen erfolgreich laufen:

```bash
npm run typecheck   # TypeScript (strict)
npm run lint        # ESLint
npm test            # Vitest
npm run build       # Produktions-Build inkl. Service Worker
```

- Neue Geschäftslogik bekommt Unit-Tests; reine Aggregationen als pure Funktionen schreiben
  (vgl. `buildDashboardSummary`).
- TypeScript `strict` + `noUncheckedIndexedAccess` – kein `any`, keine `@ts-ignore`.

## 6. UI & Design

- Mobile-first, iPhone-optimiert, Safe Areas beachten (`pt-safe`, `pb-safe`, `px-safe`).
- Nur semantische Farb-Tokens verwenden (`bg-surface`, `text-muted`, `bg-accent` …),
  damit Light und Dark Mode stimmen.
- Ein Akzent, ruhige Flächen, große Bilder, abgerundete Karten (`rounded-card`), dezente
  Animationen; keine überladenen Dashboards, keine bunten Effekte ohne Funktion.
- Wiederverwendbare Bausteine in `src/components/ui` statt Einzellösungen.
- Touch-Ziele ≥ 44 pt, Texte ≥ 13 pt, Barrierefreiheit (Rollen, Labels, Fokus) beachten.
- Leere Zustände immer gestalten (`EmptyState`).

## 7. Arbeitsweise in Phasen

Die Entwicklung folgt ROADMAP.md. Nach Abschluss einer Phase: Dokumentation aktualisieren,
Tests/Build ausführen, committen, pushen und **auf die Freigabe des Nutzers warten**,
bevor die nächste Phase beginnt.
