import { BackHeader } from '@/components/ui/BackHeader';
import { Card } from '@/components/ui/Card';

const SECTIONS: { title: string; text: string }[] = [
  {
    title: 'Alles bleibt auf diesem Gerät',
    text: 'Personen, Erlebnisse, Fotos und Einstellungen werden ausschließlich lokal im Browser-Speicher (IndexedDB) abgelegt. Es gibt keinen Server, kein Konto, keine Cloud-Synchronisation, kein Tracking und keine Werbung.',
  },
  {
    title: 'Keine Verbindungen nach außen',
    text: 'Die App lädt keine externen Schriften, Karten oder Skripte. Eine strenge Content-Security-Policy verhindert Verbindungen zu fremden Servern.',
  },
  {
    title: 'Fotos',
    text: 'Fotos werden nur über die Dateiauswahl importiert. Beim Import werden sie lokal neu kodiert – dabei werden Metadaten wie GPS-Standort und Kameradaten entfernt. Kein Bild verlässt das Gerät automatisch.',
  },
  {
    title: 'Verschlüsselung',
    text: 'Nach dem Einrichten werden alle Inhalte – auch Fotos – mit AES-256-GCM verschlüsselt. Der Schlüssel wird aus deiner PIN bzw. deinem Passwort abgeleitet (PBKDF2, 600.000 Durchläufe) und existiert entsperrt nur im Arbeitsspeicher. PIN und Passwort werden nie gespeichert.',
  },
  {
    title: 'Was eine PIN leisten kann – und was nicht',
    text: 'Eine 6-stellige PIN schützt vor neugierigen Personen mit deinem entsperrten iPhone. Wer jedoch eine Kopie des Gerätespeichers besitzt, kann eine kurze PIN durchprobieren. Echten Schutz auch dagegen bietet der Modus „Hoher Schutz“ (nur Passwort). Backups sind immer mit einem langen Passwort verschlüsselt.',
  },
  {
    title: 'Backups',
    text: 'Backups sind verschlüsselte Dateien, die du selbst speicherst (z. B. „In Dateien sichern“). Es gibt keinen automatischen Upload. Legst du die Datei in iCloud Drive ab, liegt sie dort – aber verschlüsselt.',
  },
  {
    title: 'Daten anderer Menschen',
    text: 'Du speicherst Informationen über andere Personen. Bitte nur mit deren Einverständnis bzw. in angemessenem Umfang. Pro Person kann der Einwilligungsstatus festgehalten werden; Personen lassen sich vollständig löschen und exportieren.',
  },
  {
    title: 'Grenzen einer Web-App',
    text: 'Der Browser kann gespeicherte Daten bei Speichermangel oder nach längerer Nichtnutzung entfernen. iOS löscht die Daten beim Entfernen der App vom Home-Bildschirm. Regelmäßige verschlüsselte Backups sind deshalb wichtig.',
  },
];

export function PrivacyPage() {
  return (
    <>
      <BackHeader backLabel="Einstellungen" fallback="/einstellungen" />
      <h1 className="pb-5 pt-1 text-[28px] font-bold tracking-tight">Datenschutz & Sicherheit</h1>
      <div className="space-y-3">
        {SECTIONS.map((section) => (
          <Card key={section.title} className="p-4">
            <h2 className="text-[17px] font-semibold">{section.title}</h2>
            <p className="mt-1 text-[15px] leading-snug text-muted">{section.text}</p>
          </Card>
        ))}
      </div>
    </>
  );
}
