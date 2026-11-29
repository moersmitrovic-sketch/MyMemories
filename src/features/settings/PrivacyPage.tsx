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
    title: 'Verschlüsselung (ab Phase 6)',
    text: 'Inhalte werden mit AES-256-GCM verschlüsselt. Der Schlüssel wird aus deiner PIN bzw. deinem Passwort abgeleitet (PBKDF2). Eine kurze PIN schützt vor neugierigen Blicken, aber nicht vor gezielten Angriffen mit Zugriff auf den Gerätespeicher – Details in SECURITY.md.',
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
