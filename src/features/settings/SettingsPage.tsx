import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Archive,
  Database,
  Download,
  FlaskConical,
  HardDrive,
  Image as ImageIcon,
  MapPinOff,
  Info,
  KeyRound,
  KeySquare,
  ShieldCheck,
  Lock,
  Shield,
  Smartphone,
  Timer,
  Trash2,
  Upload,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { useTheme } from '@/app/theme';
import { getSettings, updateSettings } from '@/db/repositories/meta';
import { Switch } from '@/components/ui/Switch';
import { getStorageInfo, deleteAllData } from '@/services/dataManagement';
import { hasDemoData, loadDemoData, removeDemoData } from '@/services/demo/demoData';
import { formatBytes, formatRelative } from '@/lib/format';
import { APP_VERSION } from '@/app/version';
import { OptionPickerSheet } from '@/components/form/OptionPickerSheet';
import { lockApp, useVault } from '@/security/useVault';

const AUTO_LOCK_OPTIONS = [1, 5, 15, 30, 60, 0];
const AUTO_LOCK_LABEL = (minutes: number) => (minutes === 0 ? 'Nur manuell' : minutes === 60 ? 'Nach 1 Stunde' : `Nach ${minutes} Min.`);
import type { ThemePreference } from '@/domain/types';

export function SettingsPage() {
  const { preference, setPreference } = useTheme();
  const settings = useLiveQuery(getSettings, []);
  const demoLoaded = useLiveQuery(hasDemoData, []);
  const storage = useLiveQuery(getStorageInfo, []);
  const [confirm, setConfirm] = useState<'deleteAll' | 'removeDemo' | null>(null);
  const [busy, setBusy] = useState(false);

  const vault = useVault();
  const [autoLockOpen, setAutoLockOpen] = useState(false);
  const [now] = useState(() => Date.now());
  const backupOverdue = vault.status !== 'unprotected' && (!settings?.lastBackupAt || now - settings.lastBackupAt > 30 * 86_400_000);

  return (
    <>
      <PageHeader title="Einstellungen" />

      <ListGroup title="Darstellung">
        <div className="p-4">
          <SegmentedControl<ThemePreference>
            ariaLabel="Design"
            value={preference}
            onChange={setPreference}
            options={[
              { value: 'system', label: 'Automatisch' },
              { value: 'light', label: 'Hell' },
              { value: 'dark', label: 'Dunkel' },
            ]}
          />
        </div>
      </ListGroup>

      {vault.status === 'unprotected' ? (
        <ListGroup
          title="Sicherheit"
          footer="Deine Daten sind noch nicht verschlüsselt. Richte PIN und Passwort ein, bevor du echte Daten speicherst."
        >
          <ListRow icon={ShieldCheck} iconClassName="bg-[#5a5fd6]" label="PIN & Verschlüsselung einrichten" to="/einstellungen/sicherheit/einrichten" />
        </ListGroup>
      ) : (
        <ListGroup
          title="Sicherheit"
          footer={
            vault.hasPin
              ? 'Daten sind mit AES-256 verschlüsselt. Entsperren mit PIN, Passwort als Rückfallebene.'
              : 'Hoher Schutz: Daten sind mit AES-256 verschlüsselt, Entsperren nur mit Passwort.'
          }
        >
          <ListRow icon={Lock} iconClassName="bg-[#5a5fd6]" label="Jetzt sperren" onClick={lockApp} />
          <ListRow icon={KeyRound} iconClassName="bg-[#5a5fd6]" label={vault.hasPin ? 'PIN ändern' : 'PIN einrichten'} to="/einstellungen/sicherheit/pin" />
          <ListRow icon={KeySquare} iconClassName="bg-[#5a5fd6]" label="Passwort ändern" to="/einstellungen/sicherheit/passwort" />
          <ListRow
            icon={Timer}
            iconClassName="bg-[#5a5fd6]"
            label="Automatische Sperre"
            detail={settings ? AUTO_LOCK_LABEL(settings.autoLockMinutes) : ''}
            onClick={() => setAutoLockOpen(true)}
          />
        </ListGroup>
      )}

      <ListGroup
        title="Datensicherung"
        footer={
          backupOverdue
            ? 'Dein letztes Backup ist älter als 30 Tage. Erstelle ein neues und speichere es in der Dateien-App.'
            : 'Backups werden verschlüsselt und nur dort gespeichert, wo du sie ablegst – z. B. in der Dateien-App. Es gibt keinen Cloud-Upload.'
        }
      >
        <ListRow icon={Download} iconClassName="bg-[#2f8f5b]" label="Backup erstellen" to="/einstellungen/backup" />
        <ListRow icon={Upload} iconClassName="bg-[#2f8f5b]" label="Backup wiederherstellen" to="/einstellungen/wiederherstellen" />
        <ListRow
          icon={Archive}
          iconClassName={backupOverdue ? 'bg-warning' : 'bg-[#2f8f5b]'}
          label="Letztes Backup"
          detail={settings?.lastBackupAt ? formatRelative(settings.lastBackupAt) : 'Noch keins'}
        />
      </ListGroup>

      <ListGroup
        title="Fotos"
        footer={
          settings?.stripImageMetadata === false
            ? 'Achtung: Bei ausgeschalteter Verkleinerung bleiben Standort- und Kameradaten im Original erhalten.'
            : 'Fotos werden beim Import lokal neu gespeichert. Dabei werden Standort (GPS) und Kameradaten entfernt.'
        }
      >
        <ListRow
          icon={ImageIcon}
          iconClassName="bg-[#e0674f]"
          label="Fotos verkleinern"
          trailing={
            settings && (
              <Switch
                label="Fotos verkleinern"
                checked={settings.imageCompression.enabled}
                onChange={(enabled) => updateSettings({ imageCompression: { ...settings.imageCompression, enabled } })}
              />
            )
          }
        />
        {settings?.imageCompression.enabled && (
          <div className="space-y-3 border-b border-separator px-4 py-3">
            <div>
              <p className="mb-1.5 text-[13px] text-muted">Maximale Kantenlänge</p>
              <SegmentedControl<string>
                ariaLabel="Maximale Kantenlänge"
                value={String(settings.imageCompression.maxDimension)}
                onChange={(v) => updateSettings({ imageCompression: { ...settings.imageCompression, maxDimension: Number(v) } })}
                options={[
                  { value: '1600', label: '1600 px' },
                  { value: '2048', label: '2048 px' },
                  { value: '3072', label: '3072 px' },
                ]}
              />
            </div>
            <div>
              <p className="mb-1.5 text-[13px] text-muted">Qualität</p>
              <SegmentedControl<string>
                ariaLabel="Qualität"
                value={String(settings.imageCompression.quality)}
                onChange={(v) => updateSettings({ imageCompression: { ...settings.imageCompression, quality: Number(v) } })}
                options={[
                  { value: '0.75', label: 'Kompakt' },
                  { value: '0.85', label: 'Ausgewogen' },
                  { value: '0.92', label: 'Hoch' },
                ]}
              />
            </div>
          </div>
        )}
        <ListRow
          icon={MapPinOff}
          iconClassName="bg-[#e0674f]"
          label="Metadaten entfernen"
          trailing={
            settings && (
              <Switch
                label="Metadaten entfernen"
                checked={settings.stripImageMetadata}
                onChange={(stripImageMetadata) => updateSettings({ stripImageMetadata })}
              />
            )
          }
        />
      </ListGroup>

      <ListGroup title="Speicher">
        <ListRow
          icon={HardDrive}
          iconClassName="bg-[#6e6e73]"
          label="Speicherverbrauch"
          detail={storage?.usage != null ? formatBytes(storage.usage) : '–'}
        />
        <ListRow
          icon={Shield}
          iconClassName="bg-[#6e6e73]"
          label="Dauerhafter Speicher"
          detail={storage?.persisted == null ? '–' : storage.persisted ? 'Aktiv' : 'Nicht gewährt'}
        />
        <ListRow icon={Database} iconClassName="bg-[#6e6e73]" label="Datenbank" to="/einstellungen/datenbank" />
      </ListGroup>

      <ListGroup
        title="Testdaten"
        footer="Die Demo-Daten sind vollständig synthetisch (erfundene Namen, generierte Bilder) und lassen sich gezielt wieder entfernen."
      >
        {demoLoaded ? (
          <ListRow
            icon={FlaskConical}
            iconClassName="bg-[#c27c00]"
            label="Demo-Daten entfernen"
            onClick={() => setConfirm('removeDemo')}
          />
        ) : (
          <ListRow
            icon={FlaskConical}
            iconClassName="bg-[#c27c00]"
            label={busy ? 'Wird geladen …' : 'Demo-Daten laden'}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await loadDemoData();
              } finally {
                setBusy(false);
              }
            }}
          />
        )}
      </ListGroup>

      <ListGroup title="Info">
        <ListRow icon={Smartphone} iconClassName="bg-accent" label="Auf dem iPhone installieren" to="/einstellungen/installation" />
        <ListRow icon={Shield} iconClassName="bg-accent" label="Datenschutz & Sicherheit" to="/einstellungen/datenschutz" />
        <ListRow icon={Info} iconClassName="bg-accent" label="Version" detail={APP_VERSION} />
      </ListGroup>

      <ListGroup footer="Löscht alle Personen, Projekte, Erlebnisse, Fotos, Vorlagen und Einstellungen unwiderruflich von diesem Gerät.">
        <ListRow icon={Trash2} iconClassName="bg-danger" label="Sämtliche Daten löschen" destructive onClick={() => setConfirm('deleteAll')} />
      </ListGroup>

      <OptionPickerSheet
        open={autoLockOpen}
        title="Automatische Sperre"
        value={settings?.autoLockMinutes ?? 5}
        options={AUTO_LOCK_OPTIONS.map((minutes) => ({ value: minutes, label: AUTO_LOCK_LABEL(minutes) }))}
        onSelect={(autoLockMinutes) => void updateSettings({ autoLockMinutes })}
        onClose={() => setAutoLockOpen(false)}
      />

      <ConfirmSheet
        open={confirm === 'deleteAll'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          await deleteAllData();
          setPreference('system');
          if (import.meta.env.MODE !== 'test') window.location.assign(window.location.pathname);
        }}
        title="Sämtliche Daten löschen?"
        description="Alle Daten werden unwiderruflich von diesem Gerät entfernt. Ohne Backup ist keine Wiederherstellung möglich."
        confirmLabel="Endgültig löschen"
        confirmPhrase="LÖSCHEN"
        destructive
      />
      <ConfirmSheet
        open={confirm === 'removeDemo'}
        onClose={() => setConfirm(null)}
        onConfirm={removeDemoData}
        title="Demo-Daten entfernen?"
        description="Nur die synthetischen Demo-Datensätze werden gelöscht. Eigene Einträge bleiben erhalten."
        confirmLabel="Demo-Daten entfernen"
        destructive
      />
    </>
  );
}
