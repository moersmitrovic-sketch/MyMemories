# Sicherheitskonzept von MyMemories

MyMemories speichert private Informationen über Menschen. Dieses Dokument beschreibt,
**was die App schützt, wie sie es schützt – und was eine browserbasierte App grundsätzlich
nicht leisten kann.** Es werden bewusst keine Versprechen gemacht, die technisch nicht
haltbar sind.

> **Aktueller Stand (Phase 2):** Kryptografie-Bausteine, Payload-Codec und das
> verschlüsselungsfähige Datenbankmodell sind implementiert und getestet. PIN-Sperre,
> aktive Verschlüsselung und verschlüsselte Backups folgen in **Phase 6**.
> **Bis dahin dürfen ausschließlich synthetische Testdaten verwendet werden.**

## 1. Schutzziele

| Ziel | Maßnahme |
| --- | --- |
| Keine Weitergabe an Dritte | Kein Server, keine Registrierung, kein Tracking, keine Analytics, keine Werbung, keine externen Ressourcen; strenge Content-Security-Policy (`default-src 'self'`, `connect-src 'self'`). |
| Vertraulichkeit der gespeicherten Daten | AES-256-GCM-Verschlüsselung aller Inhalte (ab Phase 6). |
| Schutz vor Gelegenheitszugriff (Gerät entsperrt in fremder Hand) | App-PIN, automatische und manuelle Sperre (ab Phase 6). |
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

## 3. Schlüsselkonzept (Umsetzung Phase 6)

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
3. **Fehlversuche:** steigende Wartezeiten ab 5 Fehlversuchen; nach 10 Fehlversuchen wird die
   PIN-Entsperrung deaktiviert und das Passwort verlangt.
4. **Modus „Hoher Schutz“ (optional):** Kein PIN-verpackter DEK; Entsperren nur mit dem Passwort.
   Das ist die einzige Variante, die auch gegen Angreifer mit Kopie des Gerätespeichers hilft.
5. **Sperren:** Bei Sperre (manuell, nach konfigurierbarer Inaktivität oder Hintergrund-Wechsel)
   wird der DEK aus dem Speicher entfernt und die Oberfläche neu geladen, damit keine
   entschlüsselten Daten im React-State verbleiben.
6. **Migration:** Beim Aktivieren werden alle bestehenden `enc: 'none'`-Payloads einmalig verschlüsselt.

### Warum PIN **und** Passwort?

Eine 6-stellige PIN hat nur 10⁶ Möglichkeiten. Wer eine Kopie der Datenbank besitzt, kann
diese **offline** durchprobieren – trotz 600 000 PBKDF2-Iterationen auf moderner Hardware in
Minuten bis wenigen Stunden. Die Fehlversuchssperre wirkt nur innerhalb der App, nicht gegen
Offline-Angriffe. Die PIN schützt daher vor **neugierigen Personen mit Zugriff auf das
entsperrte Telefon**, nicht vor forensischen Angriffen. Für echten kryptografischen Schutz sind
ein langes Passwort bzw. der Modus „Hoher Schutz“ nötig – und für Backups ist ein starkes
Passwort deshalb **Pflicht**.

## 4. Backups (Phase 6)

- Eine Datei (`.mymemories`) mit Klartext-Header (Formatversion, Schema-Version, KDF-Parameter, Salt, IV)
  und AES-GCM-verschlüsseltem Inhalt (alle Tabellen inkl. Fotos und Vorlagen).
- Eigener Salt und eigene Schlüsselableitung aus dem **Backup-Passwort (≥ 12 Zeichen, Stärkeprüfung)**.
- Integritätsprüfung (GCM-Tag + SHA-256) **vor** jeder Wiederherstellung.
- Wiederherstellen erst nach ausdrücklicher Bestätigung; Ersetzen der Daten in einer Transaktion.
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

## 6. Weitere Regeln

- Keine sensiblen Informationen in Logs: `console.error` erhält nur Fehlertypen, nie Inhalte.
- `localStorage` enthält ausschließlich nicht-sensible UI-Präferenzen: Theme (`mm.theme`) und Personen-Ansicht Liste/Galerie (`mm.personsView`).
- Die Tabelle `meta` ist unverschlüsselt und darf nie persönliche Inhalte enthalten.
- Fotos werden nur nach aktiver Auswahl durch den Nutzer importiert und nie hochgeladen.
- Repository: keine echten Personendaten, Fotos, Backups, Schlüssel oder Zugangsdaten committen
  (`.gitignore` schließt u. a. `*.mymemories`, `backups/`, `.env*` aus).

## 7. Datenschutz gegenüber Dritten

Die App speichert Daten über andere Menschen. Bitte nur mit deren Einverständnis bzw. in
angemessenem Umfang. Unterstützt wird das durch:

- Einwilligungsstatus pro Person (`consent`: unbekannt / erteilt / nicht erforderlich),
- vollständiges Löschen einer Person inkl. Fotos und Verknüpfungen,
- Export aller Daten einer Person als JSON inkl. Fotos (seit Phase 2; die Datei ist unverschlüsselt, darauf weist die App vor dem Export hin),
- „Sämtliche Daten löschen“ in den Einstellungen.

## 8. Sicherheitslücken melden

Dies ist ein privates Projekt. Hinweise bitte als privates Issue an den Repository-Inhaber –
nicht öffentlich und niemals mit echten personenbezogenen Daten.
