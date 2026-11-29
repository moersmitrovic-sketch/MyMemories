import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCircle2, FileArchive, ShieldAlert } from 'lucide-react';
import { NavBar } from '@/components/ui/NavBar';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { FormSection } from '@/components/form/FormFields';
import { PasswordField } from '@/components/security/PasswordField';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { getSettings } from '@/db/repositories/meta';
import { BackupError, createBackup, markBackupCreated, openBackup, readBackupHeader, restoreBackup, type ParsedBackup } from '@/services/backup';
import { saveFile } from '@/services/fileExport';
import { validateBackupPassword } from '@/security/passwordPolicy';
import { formatNumber, formatRelative } from '@/lib/format';

const dateTime = new Intl.DateTimeFormat('de-DE', { dateStyle: 'long', timeStyle: 'short' });

export function BackupCreatePage() {
  const navigate = useNavigate();
  const settings = useLiveQuery(getSettings, []);
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ fileName: string; persons: number; photos: number } | null>(null);

  const run = async () => {
    const e = validateBackupPassword(password) ?? (password !== repeat ? 'Die Passwörter stimmen nicht überein.' : null);
    if (e) return setError(e);
    setBusy(true);
    setError(null);
    try {
      const { bytes, counts, fileName } = await createBackup(password);
      const result = await saveFile(new Blob([bytes], { type: 'application/octet-stream' }), fileName);
      if (result === 'cancelled') {
        setError('Speichern abgebrochen – es wurde kein Backup gesichert.');
      } else {
        await markBackupCreated();
        setDone({ fileName, persons: counts.persons, photos: counts.photos });
        setPassword('');
        setRepeat('');
      }
    } catch (err) {
      setError(err instanceof BackupError ? err.message : 'Das Backup konnte nicht erstellt werden.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <NavBar backLabel="Einstellungen" backTo="/einstellungen" title="Backup erstellen" />
      <div className="animate-fade-in pt-2">
        {done ? (
          <div className="flex flex-col items-center px-4 pt-8 text-center">
            <CheckCircle2 className="mb-4 h-14 w-14 text-success" />
            <h1 className="text-[24px] font-bold tracking-tight">Backup erstellt</h1>
            <p className="mt-2 text-[15px] leading-snug text-muted">
              „{done.fileName}“ mit {formatNumber(done.persons)} Personen und {formatNumber(done.photos)} Fotos. Bewahre die Datei
              an einem sicheren Ort auf, z. B. in der Dateien-App oder auf einem USB-Stick.
            </p>
            <Button size="lg" className="mt-6" onClick={() => navigate('/einstellungen', { replace: true })}>
              Fertig
            </Button>
          </div>
        ) : (
          <>
            <Card className="mb-6 flex gap-3 p-4">
              <FileArchive className="mt-0.5 h-6 w-6 shrink-0 text-accent" />
              <p className="text-[15px] leading-snug">
                Enthält alle Personen, Projekte, Erlebnisse, Fotos, Vorlagen und Einstellungen – verschlüsselt mit einem eigenen Passwort.
                Auf dem iPhone wählst du anschließend <strong>„In Dateien sichern“</strong>. Es erfolgt kein automatischer Upload.
              </p>
            </Card>
            <FormSection
              title="Backup-Passwort"
              footer="Mindestens 12 Zeichen. Ohne dieses Passwort lässt sich das Backup nicht wiederherstellen. Du kannst dasselbe Passwort wie für die App verwenden."
            >
              <PasswordField label="Passwort" value={password} onChange={setPassword} autoComplete="new-password" showStrength autoFocus />
              <PasswordField label="Passwort wiederholen" value={repeat} onChange={setRepeat} autoComplete="new-password" onEnter={run} />
            </FormSection>
            {error && <p role="alert" className="mb-4 rounded-2xl bg-danger/12 px-4 py-3 text-[15px] text-danger">{error}</p>}
            <Button size="lg" onClick={run} disabled={busy}>
              {busy ? 'Backup wird erstellt …' : 'Verschlüsseltes Backup erstellen'}
            </Button>
            <p className="mt-3 text-center text-[13px] text-muted">
              Letztes Backup: {settings?.lastBackupAt ? formatRelative(settings.lastBackupAt) : 'noch keins'}
            </p>
          </>
        )}
      </div>
    </>
  );
}

export function BackupRestorePage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array; createdAt: string; appVersion: string } | null>(null);
  const [password, setPassword] = useState('');
  const [parsed, setParsed] = useState<ParsedBackup | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [restored, setRestored] = useState(false);

  const choose = async (selected: File | undefined) => {
    if (!selected) return;
    setError(null);
    setParsed(null);
    try {
      const bytes = new Uint8Array(await selected.arrayBuffer());
      const header = readBackupHeader(bytes);
      setFile({ name: selected.name, bytes, createdAt: header.createdAt, appVersion: header.appVersion });
    } catch (err) {
      setFile(null);
      setError(err instanceof BackupError ? err.message : 'Die Datei konnte nicht gelesen werden.');
    }
  };

  const check = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      setParsed(await openBackup(file.bytes, password));
    } catch (err) {
      setError(err instanceof BackupError ? err.message : 'Das Backup konnte nicht geprüft werden.');
    } finally {
      setBusy(false);
    }
  };

  const counts = parsed?.archive.counts;

  return (
    <>
      <NavBar backLabel="Einstellungen" backTo="/einstellungen" title="Wiederherstellen" />
      <div className="animate-fade-in pt-2">
        {restored ? (
          <div className="flex flex-col items-center px-4 pt-8 text-center">
            <CheckCircle2 className="mb-4 h-14 w-14 text-success" />
            <h1 className="text-[24px] font-bold tracking-tight">Wiederhergestellt</h1>
            <p className="mt-2 text-[15px] text-muted">Alle Daten aus dem Backup sind jetzt auf diesem Gerät.</p>
            <Button size="lg" className="mt-6" onClick={() => window.location.assign(window.location.pathname)}>
              App neu starten
            </Button>
          </div>
        ) : (
          <>
            <Card className="mb-6 flex gap-3 p-4">
              <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-warning" />
              <p className="text-[15px] leading-snug">
                Beim Wiederherstellen werden <strong>alle aktuellen Daten auf diesem Gerät ersetzt</strong>. PIN und Passwort dieses
                Geräts bleiben erhalten.
              </p>
            </Card>

            <FormSection title="1. Backup-Datei">
              <button type="button" onClick={() => inputRef.current?.click()} className="flex min-h-[56px] w-full items-center gap-3 px-4 text-left active:bg-fill">
                <FileArchive className="h-6 w-6 shrink-0 text-accent" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px]">{file ? file.name : 'Datei auswählen'}</span>
                  {file && <span className="block text-[13px] text-muted">Erstellt am {dateTime.format(new Date(file.createdAt))} · App {file.appVersion}</span>}
                </span>
              </button>
              <input ref={inputRef} type="file" className="hidden" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ''; }} />
            </FormSection>

            {file && (
              <FormSection title="2. Backup-Passwort">
                <PasswordField label="Passwort" value={password} onChange={setPassword} autoComplete="current-password" onEnter={check} />
              </FormSection>
            )}

            {error && <p role="alert" className="mb-4 rounded-2xl bg-danger/12 px-4 py-3 text-[15px] text-danger">{error}</p>}

            {file && !parsed && (
              <Button size="lg" onClick={check} disabled={busy || !password}>
                {busy ? 'Wird geprüft …' : 'Backup prüfen'}
              </Button>
            )}

            {parsed && counts && (
              <>
                <FormSection title="3. Inhalt" footer="Integrität und Passwort wurden erfolgreich geprüft.">
                  <dl className="grid grid-cols-2 gap-3 p-4">
                    {([['Personen', counts.persons], ['Erlebnisse', counts.experiences], ['Projekte', counts.projects], ['Fotos', counts.photos]] as const).map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-[13px] text-muted">{label}</dt>
                        <dd className="text-[22px] font-bold tabular">{formatNumber(value)}</dd>
                      </div>
                    ))}
                  </dl>
                </FormSection>
                <Button size="lg" variant="danger" onClick={() => setConfirm(true)}>
                  Daten ersetzen und wiederherstellen
                </Button>
              </>
            )}
          </>
        )}
      </div>

      <ConfirmSheet
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={async () => {
          if (!parsed) return;
          await restoreBackup(parsed);
          setRestored(true);
        }}
        title="Alle Daten ersetzen?"
        description="Die aktuellen Daten auf diesem Gerät werden vollständig durch das Backup ersetzt. Das lässt sich nicht rückgängig machen."
        confirmLabel="Ersetzen"
        confirmPhrase="ERSETZEN"
        destructive
      />
    </>
  );
}
