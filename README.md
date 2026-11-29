# MyMemories

**Private Personen-, Erinnerungs- und Erlebnisverwaltung – vollständig lokal auf deinem iPhone.**

MyMemories ist eine installierbare Web-App (PWA) für die rein persönliche Nutzung. Du hältst
fest, wen du wann und wo kennengelernt hast, welche Erlebnisse ihr geteilt habt, ordnest Menschen
eigenen Projekten zu („Freundeskreis“, „Reisen“, „Wandern“ …) und verfolgst eine persönliche
Länder-Challenge. Alle Daten bleiben auf deinem Gerät.

- 🔒 Keine Registrierung, kein Server, keine Cloud, kein Tracking, keine Werbung
- 📴 Offline nutzbar nach der ersten Installation
- 🇩🇪 Deutsche Oberfläche, Light & Dark Mode, für das iPhone optimiert
- 💸 Keine Kosten – nur kostenlose Open-Source-Bausteine

> ✅ **Version 1.0 – alle 7 Phasen abgeschlossen.** Bevor du echte Daten speicherst:
> Einstellungen → „PIN & Verschlüsselung einrichten“ und danach regelmäßig ein verschlüsseltes
> Backup erstellen.

## Funktionsumfang

| Bereich | Status |
| --- | --- |
| Dashboard mit Kennzahlen, Projektkacheln, neuen Erlebnissen, zuletzt bearbeiteten Personen | ✅ Phase 1 |
| Navigation, Designsystem, Light/Dark Mode, Einstellungen, Demo-Daten | ✅ Phase 1 |
| Datenbankmodell mit Migrationen, verschlüsselungsfähiges Speicherformat | ✅ Phase 1 |
| Projekte & Personen verwalten, Personenprofile, Fotoimport (ohne GPS/EXIF), Export einer Person | ✅ Phase 2 |
| Erlebnisse, Timeline mit Suche & Filtern, Fotoverwaltung, Bildeinstellungen | ✅ Phase 3 |
| Individuelle Vorlagen (14 Feldtypen), globale Suche, Filter & Sortierungen | ✅ Phase 4 |
| Statistiken (global & je Projekt) & Länder-Challenge mit Offline-Weltkarte | ✅ Phase 5 |
| PIN/Passwort, AES-256-Verschlüsselung, Auto-Sperre, verschlüsselte Backups & Wiederherstellung | ✅ Phase 6 |
| GitHub-Pages-Hosting, Offline, iOS-Startbildschirme, Barrierefreiheit, E2E-Tests | ✅ Phase 7 |

Details: [ROADMAP.md](./ROADMAP.md)

## Schnellstart unter Windows

Voraussetzungen (kostenlos):

1. [Node.js LTS](https://nodejs.org/) (Version 22 oder neuer) installieren.
2. [Git für Windows](https://git-scm.com/download/win) installieren.

Dann in der Eingabeaufforderung oder PowerShell:

```powershell
git clone <URL-deines-Repositories>
cd MyMemories
git checkout claude/mymemories-phase-1-gb4nlt   # Entwicklungsbranch (enthält Phase 1–7)
npm install
npm run dev
```

Im Browser **http://localhost:5173** öffnen. Für die iPhone-Ansicht in Chrome/Edge die
Entwicklertools öffnen (`F12`) und die Gerätesymbolleiste (`Strg+Umschalt+M`) mit „iPhone“ wählen.
Auf dem Willkommensbildschirm „Demo-Daten laden“ antippen.

### Auf dem iPhone im WLAN ansehen (nur Vorschau)

```powershell
npm run dev -- --host
```

Die angezeigte Netzwerkadresse (z. B. `http://192.168.0.23:5173`) in Safari auf dem iPhone
öffnen (PC und iPhone im selben WLAN; ggf. Windows-Firewall-Freigabe bestätigen).
Hinweis: Über `http://` funktionieren Installation und Offline-Modus **nicht** – dafür ist
HTTPS nötig (siehe unten). Für eine erste Ansicht des Designs genügt es.

### Produktions-Build lokal testen

```powershell
npm run build
npm run preview
```

## Veröffentlichen mit GitHub Pages (kostenlos)

Veröffentlicht wird **nur der Programmcode**. Deine Personen, Erlebnisse und Fotos liegen
ausschließlich verschlüsselt auf deinem iPhone und werden nie hochgeladen – auch nicht bei einem
öffentlichen Repository.

Einmalig auf github.com einrichten:

1. **Repository öffentlich machen:** Settings → General → ganz unten „Danger Zone“ →
   „Change repository visibility“ → *Public*. (Vorher den Hinweis zur Commit-E-Mail-Adresse in
   SECURITY.md lesen.)
2. **Pages aktivieren:** Settings → Pages → *Build and deployment* → Source: **GitHub Actions**.
3. **Veröffentlichen:** Der Workflow „Deploy to GitHub Pages“ läuft bei jedem Push auf `main`
   (Entwicklungsbranch per Pull Request nach `main` übernehmen) oder manuell unter
   Actions → „Deploy to GitHub Pages“ → *Run workflow* (Branch `main`).
4. Die App ist danach erreichbar unter **`https://<dein-github-name>.github.io/MyMemories/`**.

## Auf dem iPhone installieren

1. Die Pages-Adresse in **Safari** öffnen.
2. **Teilen** → **Zum Home-Bildschirm** → *Hinzufügen*.
3. MyMemories über das neue Symbol starten, **PIN & Verschlüsselung einrichten**, Daten erfassen,
   regelmäßig **Backup erstellen** („In Dateien sichern“).

Wichtig: Die installierte App und Safari haben **getrennte** Speicher. iOS löscht die Daten, wenn
das Symbol vom Home-Bildschirm entfernt wird – deshalb Backups. Updates erscheinen als Hinweis
„Neue Version verfügbar“.

Eine bebilderte Anleitung findest du auch in der App unter *Einstellungen → Auf dem iPhone installieren*.

## Befehle

| Befehl | Zweck |
| --- | --- |
| `npm run dev` | Entwicklungsserver |
| `npm run typecheck` | TypeScript-Prüfung |
| `npm run lint` | ESLint |
| `npm test` | Unit- und Integrationstests (Vitest) |
| `npm run test:e2e` | End-to-End-Tests im Browser inkl. Barrierefreiheit (einmalig `npx playwright install chromium`) |
| `npm run build` | Produktions-Build inkl. Service Worker nach `dist/` |
| `npm run preview` | Produktions-Build lokal ausliefern |
| `npm run build:map` | Weltkarte (`src/data/world-map.json`) aus Natural-Earth-Daten neu erzeugen |
| `node scripts/generate-splash.cjs` | iOS-Startbildschirme erzeugen (benötigt Playwright) |
| `node scripts/generate-icons.cjs` | App-Icons aus `scripts/icon.svg` erzeugen (benötigt Playwright) |

## Technik

React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · Dexie.js (IndexedDB) · React Router ·
vite-plugin-pwa (Workbox) · Web Crypto API · Lucide Icons · Vitest

- Architektur & Datenbankmodell: [ARCHITECTURE.md](./ARCHITECTURE.md)
- Sicherheitskonzept & Grenzen: [SECURITY.md](./SECURITY.md)
- Entwicklungsregeln: [AGENTS.md](./AGENTS.md)

## Datenschutz

Die App speichert Informationen über andere Menschen. Bitte nur mit deren Einverständnis
bzw. in angemessenem Umfang. Personen lassen sich vollständig löschen; in den Einstellungen
kann sämtliche Daten gelöscht werden. Erstelle regelmäßig verschlüsselte Backups (Einstellungen → Backup erstellen) –
iOS löscht die Daten einer Web-App, wenn sie vom Home-Bildschirm entfernt wird.

## Lizenz

Privates Projekt – alle Rechte vorbehalten.
