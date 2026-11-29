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

> ⚠️ **Entwicklungsstand: Phase 6 von 7.** Verschlüsselung, PIN-Sperre und Backups sind fertig.
> **Bevor du echte Daten speicherst:** Einstellungen → „PIN & Verschlüsselung einrichten“ und
> danach regelmäßig ein verschlüsseltes Backup erstellen. Zum Ausprobieren gibt es synthetische
> Demo-Daten. Hosting und abschließende iPhone-Tests folgen in Phase 7.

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
| Hosting, Offline-Feinschliff, iPhone-Tests | Phase 7 |

Details: [ROADMAP.md](./ROADMAP.md)

## Schnellstart unter Windows

Voraussetzungen (kostenlos):

1. [Node.js LTS](https://nodejs.org/) (Version 22 oder neuer) installieren.
2. [Git für Windows](https://git-scm.com/download/win) installieren.

Dann in der Eingabeaufforderung oder PowerShell:

```powershell
git clone <URL-deines-Repositories>
cd MyMemories
git checkout claude/mymemories-phase-1-gb4nlt   # Entwicklungsbranch (enthält Phase 1–6)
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

## Auf dem iPhone installieren (ab Phase 7 empfohlen)

PWAs benötigen eine HTTPS-Adresse. Kostenlose Möglichkeiten:

- **GitHub Pages** (kostenlos für öffentliche Repositories; für private Repositories ist ein
  kostenpflichtiger GitHub-Plan nötig). Build mit `BASE_PATH=/MyMemories/ npm run build`.
- Alternativ andere kostenlose statische Hosts (z. B. Cloudflare Pages).

Da die App keinerlei Daten an den Host sendet, liefert der Host nur den Programmcode aus.
Installation: Adresse in **Safari** öffnen → **Teilen** → **Zum Home-Bildschirm**.
Eine bebilderte Anleitung findest du auch in der App unter *Einstellungen → Auf dem iPhone installieren*.

## Befehle

| Befehl | Zweck |
| --- | --- |
| `npm run dev` | Entwicklungsserver |
| `npm run typecheck` | TypeScript-Prüfung |
| `npm run lint` | ESLint |
| `npm test` | Unit- und Integrationstests (Vitest) |
| `npm run build` | Produktions-Build inkl. Service Worker nach `dist/` |
| `npm run preview` | Produktions-Build lokal ausliefern |
| `npm run build:map` | Weltkarte (`src/data/world-map.json`) aus Natural-Earth-Daten neu erzeugen |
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
