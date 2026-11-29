# Sicherheitskonzept von MyMemories

MyMemories speichert private Informationen über Menschen. Dieses Dokument beschreibt,
**was die App schützt, wie sie es schützt – und was eine browserbasierte App grundsätzlich
nicht leisten kann.** Es werden bewusst keine Versprechen gemacht, die technisch nicht
haltbar sind.

> **Aktueller Stand (Version 1.0, Phase 7 abgeschlossen):** Verschlüsselung, PIN-/Passwort-Sperre, automatische Sperre,
> Fehlversuchsschutz und verschlüsselte Backups sind implementiert, getestet und im Browser geprüft.
> **Echte Daten erst speichern, nachdem der Schutz eingerichtet wurde** (Einstellungen →
> „PIN & Verschlüsselung einrichten“). Bis dahin zeigt das Dashboard einen Warnhinweis.

## 1. Schutzziele

| Ziel | Maßnahme |
| --- | --- |
| Keine Weitergabe an Dritte | Kein Server, keine Registrierung, kein Tracking, keine Analytics, keine Werbung, keine externen Ressourcen; strenge Content-Security-Policy (`default-src 'self'`, `connect-src 'self'`). |
| Vertraulichkeit der gespeicherten Daten | AES-256-GCM-Verschlüsselung aller Inhalte inkl. Fotos und Vorschaubilder. |
| Schutz vor Gelegenheitszugriff (Gerät entsperrt in fremder Hand) | App-PIN, automatische und manuelle Sperre, Unschärfe im App-Umschalter. |
| Integrität | GCM-Authentifizierung; AAD bindet jeden Chiffretext an Tabelle + Datensatz-ID; Backup-Prüfsumme. |
| Verfügbarkeit / kein Datenverlust | Versionierte Migrationen, verschlüsselte Backups über die Dateien-App, Bestätigung vor Überschreiben. |
| Datensparsamkeit beim Fotoimport | Neu-Kodierung per Canvas entfernt EXIF-/GPS-Metadaten (seit Phase 2, im Browser verifiziert). |

## 2. Kryptografische Bausteine (implementiert, `src/security/`)

| Baustein | Umsetzung |
| --- | --- |
| Zufall | `crypto.getRandomValues` |
| Symmetrische Verschlüsselung | AES-256-GCM, 96-Bit-IV, für jede Verschlüsselung neu und zufällig |
| Schlüsselableitung | PBKDF2-HMAC-SHA-256, **600 000 Iterationen** (OWASP-Empfehlung), 128-Bit-Salt. Parameter werden mitgespeichert, damit sie später erhöht werden können. |
| Datenschlüssel (DEK) | Zufälliger 256-Bit-AES-Schlüssel; nach dem Entpacken **nicht exportierbar** (`extractable: false`) |
| Key Wrapping | DEK wird mit dem aus PIN bzw. Passwort abgeleiteten Schlüssel (KEK) per AES-GCM verpackt |
| Kontextbindung | AAD `mymemories:<tabelle>:<id>` – vertauschte Chiffretexte werden erkannt |
| Integrität (Backups) | AES-GCM-Tag + SHA-256 über den Klartext-Inhalt |

Es wird ausschließlich die im Browser eingebaute **Web Crypto API** verwendet – keine
selbst implementierte Kryptografie. Argon2id ist nativ nicht verfügbar; ein späterer
Wechsel über eine geprüfte WASM-Bibliothek ist dank versionierter KDF-Parameter möglich.

## 3. Schlüsselkonzept (implementiert: `src/security/vault.ts`)

```
                 PIN (≥ 6 Ziffern)                         Passwort (≥ 12 Zeichen, Passphrase)
                        │ PBKDF2 (Salt A)                              │ PBKDF2 (Salt B)
                        ▼                                              ▼
                     KEK_PIN                                         KEK_PW
                        │ wrap                                         │ wrap
                        ▼                                              ▼
              DEK verpackt (meta)                            DEK verpackt (meta)
                        └──────────────── DEK (nur im Arbeitsspeicher) ┘
                                                │
                                   AES-GCM-Payloads in IndexedDB
```

1. **Einrichtung:** Der Nutzer legt eine **PIN** und ein **starkes Passwort** fest.
   Ein zufälliger DEK wird erzeugt und zweimal verpackt gespeichert (mit KEK_PIN und KEK_PW).
   Gespeichert werden nur Salts, KDF-Parameter und verpackte Schlüssel – **nie PIN, Passwort oder DEK im Klartext**.
2. **Entsperren im Alltag** mit der PIN; das Passwort dient als Rückfallebene.
3. **Fehlversuche** (`src/security/lockout.ts`): 4 freie Versuche, danach Wartezeiten von
   30 s, 1 min, 5 min, 15 min und 60 min. Nach 10 Fehlversuchen ist die PIN gesperrt, bis mit dem
   Passwort entsperrt wurde. Gilt auch für Passwortprüfungen beim Ändern von PIN/Passwort.
4. **Modus „Hoher Schutz“ (optional):** Kein PIN-verpackter DEK; Entsperren nur mit dem Passwort.
   Das ist die einzige Variante, die auch gegen Angreifer mit Kopie des Gerätespeichers hilft.
5. **Sperren:** manuell, nach einstellbarer Inaktivität (1/5/15/30/60 Minuten oder nur manuell) –
   auch wenn die App länger im Hintergrund war. Dabei wird der DEK aus dem Speicher entfernt und die
   Seite neu geladen, damit keine entschlüsselten Daten, Bild-URLs oder React-Zustände verbleiben.
   Die App startet immer gesperrt. Im Hintergrund wird der Inhalt unscharf dargestellt (Best Effort
   gegen Vorschaubilder im App-Umschalter).
6. **Migration:** Beim Aktivieren werden alle bestehenden `enc: 'none'`-Payloads verschlüsselt
   (`src/db/reencrypt.ts`). Der Vorgang ist idempotent und wird nach einer Unterbrechung beim
   nächsten Entsperren fortgesetzt; die Daten bleiben jederzeit lesbar.
7. **PIN/Passwort ändern:** erfordert immer das aktuelle Passwort. Der DEK wird dafür kurzzeitig
   exportierbar entpackt, neu verpackt und verworfen – die Daten selbst werden nicht neu verschlüsselt.
   Die PIN lässt sich entfernen („Hoher Schutz“) und später wieder einrichten.

### Warum PIN **und** Passwort?

Eine 6-stellige PIN hat nur 10⁶ Möglichkeiten. Wer eine Kopie der Datenbank besitzt, kann
diese **offline** durchprobieren – trotz 600 000 PBKDF2-Iterationen auf moderner Hardware in
Minuten bis wenigen Stunden. Die Fehlversuchssperre wirkt nur innerhalb der App, nicht gegen
Offline-Angriffe. Die PIN schützt daher vor **neugierigen Personen mit Zugriff auf das
entsperrte Telefon**, nicht vor forensischen Angriffen. Für echten kryptografischen Schutz sind
ein langes Passwort bzw. der Modus „Hoher Schutz“ nötig – und für Backups ist ein starkes
Passwort deshalb **Pflicht**.

## 4. Backups (implementiert: `src/services/backup.ts`)

- Dateiaufbau: `MYMEMBAK` | Header-Länge | Header (JSON) | AES-256-GCM-Chiffretext.
- Der Header ist nicht geheim, aber als AAD authentifiziert: Formatversion, Schema-Version,
  App-Version, Erstellungszeit, KDF-Parameter, Salt, IV und SHA-256 des Chiffretexts.
  Personenzahlen o. Ä. stehen **nur im verschlüsselten Teil**.
- Eigener Salt und eigene Schlüsselableitung (PBKDF2, 600 000) aus dem **Backup-Passwort
  (≥ 12 Zeichen, Stärkeprüfung)** – unabhängig von PIN/Passwort des Geräts.
- Integritätsprüfung vor jeder Wiederherstellung: SHA-256 (unterscheidet „Datei beschädigt“ von
  „Passwort falsch“), GCM-Authentifizierung und Strukturprüfung des Inhalts. Iterationszahlen aus
  fremden Dateien sind nach oben begrenzt.
- Neuere Backup- oder Schema-Versionen werden abgelehnt (Hinweis auf App-Aktualisierung).
- Inhalt: alle Personen, Projekte, Zuordnungen, Erlebnisse, Vorlagen, Fotos (Original + Vorschau)
  und Einstellungen. **Nicht enthalten:** PIN/Passwort-Konfiguration und Fehlversuchszähler des Geräts.
- Wiederherstellen erst nach Prüfung, Vorschau und Eingabe von „ERSETZEN“. Alle Datensätze werden
  zuerst mit dem Schlüssel des Zielgeräts neu verschlüsselt und dann in **einer** Transaktion
  ersetzt (alles oder nichts).
- Speichern über den Teilen-Dialog / „In Dateien sichern“. **Kein automatischer Cloud-Upload.**
  (Hinweis: Legt der Nutzer die Datei selbst in iCloud Drive ab, liegt sie dort – verschlüsselt.)

## 5. Bewusste Grenzen einer Browser-App

Diese Grenzen lassen sich mit einer PWA **nicht** beseitigen:

1. **Kein Hardware-Schlüsselspeicher.** Web-Apps haben keinen Zugriff auf Secure Enclave,
   Face ID oder den iOS-Schlüsselbund. Schlüssel werden aus PIN/Passwort abgeleitet.
2. **Kompromittiertes Gerät oder Browser.** Schadsoftware, ein manipuliertes Betriebssystem
   oder bösartige Browser-Erweiterungen können entschlüsselte Daten während der Nutzung lesen.
3. **Code-Integrität hängt vom Hosting ab.** Wer den Webspace oder das Repository kontrolliert,
   könnte manipulierten Code ausliefern. Gegenmaßnahmen: eigenes Repository, Branch-Schutz,
   Updates nur nach Bestätigung, keine Fremdskripte.
4. **Klartext-Metadaten.** Anzahl der Datensätze, Zeitstempel, Sortierung und die *Struktur*
   der Verknüpfungen (welche zufällige ID mit welcher verbunden ist) sind nicht verschlüsselt,
   da IndexedDB sie für Indizes benötigt. Inhalte (Namen, Orte, Notizen, Fotos) sind es.
5. **Arbeitsspeicher.** Im entsperrten Zustand liegen entschlüsselte Daten im Speicher;
   iOS kann außerdem App-Umschalter-Vorschaubilder erzeugen.
6. **Speicherlöschung durch das System.** Browser dürfen Daten bei Speichermangel entfernen;
   iOS löscht die Daten einer Home-Bildschirm-App beim Entfernen der App. → **Backups!**
7. **Vergessene PIN *und* vergessenes Passwort** bedeuten unwiderruflichen Datenverlust.
   Es gibt bewusst keine Hintertür.

### Weitere bekannte Grenzen der Umsetzung

8. **Fehlversuchszähler lokal:** Er steht in derselben Datenbank und kann von jemandem mit
   Schreibzugriff auf den Gerätespeicher zurückgesetzt werden (siehe „Warum PIN und Passwort?“).
9. **Unverschlüsselte Datensätze werden akzeptiert:** Damit eine unterbrochene Migration
   fortgesetzt werden kann, liest die App auch `enc: 'none'`. Wer Schreibzugriff auf den Speicher
   hat, könnte also Datensätze unterschieben (Integrität, nicht Vertraulichkeit) – sie werden beim
   nächsten Entsperren verschlüsselt.
10. **Rechenaufwand:** PBKDF2 mit 600 000 Iterationen dauert auf aktuellen Geräten deutlich unter
    einer Sekunde (gemessen in Chromium: Entsperren ≈ 0,4 s). Ältere iPhones können länger brauchen.
11. **Backups im Arbeitsspeicher:** Backup und Wiederherstellung arbeiten vollständig im Speicher.
    Sehr große Fotosammlungen (mehrere hundert MB) können auf älteren Geräten an Grenzen stoßen.

## 6. Hosting über GitHub Pages (öffentliches Repository)

- Öffentlich sind **nur Programmcode, Dokumentation und synthetische Testdaten**. Nutzerdaten
  verlassen das Gerät nie; die App baut keine Verbindungen zu fremden Servern auf (CSP `'self'`).
- **Clickjacking:** GitHub Pages kann keine `frame-ancestors`/`X-Frame-Options`-Header senden.
  Die App prüft daher vor dem Start, ob sie in einem fremden Rahmen läuft, und startet dann nicht
  (`public/theme-init.js`, `src/main.tsx`, E2E-getestet).
- **Gemeinsamer Ursprung:** Alle Pages-Projekte eines Kontos laufen unter derselben Herkunft
  `https://<name>.github.io`. Weitere Pages-Projekte desselben Kontos könnten technisch auf den
  (verschlüsselten) Speicher zugreifen bzw. Code auf dieser Herkunft ausführen. Empfehlung: unter
  diesem GitHub-Konto **keine weiteren Pages-Projekte** veröffentlichen (oder eine eigene Domain nutzen).
- **Code-Integrität:** Wer Schreibzugriff auf das Repository hat, bestimmt den ausgelieferten Code.
  Empfehlung: Zwei-Faktor-Anmeldung bei GitHub, Branch-Schutz für `main`, keine fremden Mitwirkenden.
  Updates werden nicht still eingespielt, sondern per Hinweis angeboten.
- **Commit-Metadaten:** In einem öffentlichen Repository sind Autorname und E-Mail-Adresse **aller**
  Commits sichtbar. Vor dem Veröffentlichen prüfen (`git log --format='%an <%ae>'`) und auf GitHub
  „Keep my email addresses private“ aktivieren; bestehende Commits ändern sich dadurch nicht.

## 7. Abschlussprüfung (Version 1.0)

Geprüft und – wo nötig – behoben:

| Prüfpunkt | Ergebnis |
| --- | --- |
| Klartext in IndexedDB nach Einrichtung | 0 unverschlüsselte Payloads, keine Inhalte/PIN/Passwort auffindbar (Unit- und E2E-Test) |
| PBKDF2-Stärke im Produktions-Build | 600 000 Iterationen; Testwert nicht im Build enthalten |
| Gefährliche APIs (`eval`, `innerHTML`, `dangerouslySetInnerHTML`) | nicht verwendet |
| Logs | nur Fehlertypen; zwei Stellen mit vollständigem Fehlerobjekt korrigiert |
| `localStorage` | nur Theme und Personen-Ansicht |
| Externe Verbindungen | keine; CSP `default-src 'self'` im Build; Fremd-URLs nur als Text in Bibliotheks-Fehlermeldungen |
| Backup | Manipulation, Kürzung, falsches Passwort, fremde und neuere Dateien werden erkannt |
| Fotoimport | SVG abgelehnt, EXIF/GPS entfernt (im Browser verifiziert) |
| Einbetten in fremde Seiten | verhindert (E2E-Test) |
| Abhängigkeiten | `npm audit --omit=dev`: 0 Schwachstellen; 4 „moderate“ Meldungen nur in Build-Werkzeugen (workbox-build → glob/minimatch) |

## 8. Weitere Regeln

- Keine sensiblen Informationen in Logs: `console.error` erhält nur Fehlertypen, nie Inhalte.
- Die Tabelle `meta` enthält zusätzlich die Sicherheitskonfiguration (Salts, KDF-Parameter, verpackte Schlüssel) und den Fehlversuchszähler – beides ohne Geheimnisse im Klartext.
- `localStorage` enthält ausschließlich nicht-sensible UI-Präferenzen: Theme (`mm.theme`) und Personen-Ansicht Liste/Galerie (`mm.personsView`).
- Die Tabelle `meta` ist unverschlüsselt und darf nie persönliche Inhalte enthalten.
- Fotos werden nur nach aktiver Auswahl durch den Nutzer importiert und nie hochgeladen.
- Repository: keine echten Personendaten, Fotos, Backups, Schlüssel oder Zugangsdaten committen
  (`.gitignore` schließt u. a. `*.mymemories`, `backups/`, `.env*` aus).

## 9. Datenschutz gegenüber Dritten

Die App speichert Daten über andere Menschen. Bitte nur mit deren Einverständnis bzw. in
angemessenem Umfang. Unterstützt wird das durch:

- Einwilligungsstatus pro Person (`consent`: unbekannt / erteilt / nicht erforderlich),
- vollständiges Löschen einer Person inkl. Fotos und Verknüpfungen,
- Export aller Daten einer Person als JSON inkl. Fotos (seit Phase 2; die Datei ist unverschlüsselt, darauf weist die App vor dem Export hin),
- „Sämtliche Daten löschen“ in den Einstellungen.

## 10. Sicherheitslücken melden

Dies ist ein privates Projekt. Hinweise bitte als privates Issue an den Repository-Inhaber –
nicht öffentlich und niemals mit echten personenbezogenen Daten.
