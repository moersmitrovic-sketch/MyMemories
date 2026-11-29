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
import type { ThemePreference } from '@/domain/types';

export function SettingsPage() {
  const { preference, setPreference } = useTheme();
  const settings = useLiveQuery(getSettings, []);
  const demoLoaded = useLiveQuery(hasDemoData, []);
  const storage = useLiveQuery(getStorageInfo, []);
  const [confirm, setConfirm] = useState<'deleteAll' | 'removeDemo' | null>(null);
  const [busy, setBusy] = useState(false);

  const phase6 = <span className="text-[15px] text-subtle">Phase 6</span>;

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

      <ListGroup
        title="Sicherheit"
        footer="PIN-Sperre und Verschlüsselung werden in Phase 6 aktiviert. Die Datenbank ist bereits darauf vorbereitet."
      >
        <ListRow icon={KeyRound} iconClassName="bg-[#5a5fd6]" label="PIN ändern" trailing={phase6} disabled />
        <ListRow
          icon={Timer}
          iconClassName="bg-[#5a5fd6]"
          label="Automatische Sperre"
          detail={settings ? (settings.autoLockMinutes ? `${settings.autoLockMinutes} Min.` : 'Aus') : ''}
          disabled
        />
        <ListRow icon={Lock} iconClassName="bg-[#5a5fd6]" label="Jetzt sperren" trailing={phase6} disabled />
      </ListGroup>

      <ListGroup
        title="Datensicherung"
        footer="Backups werden verschlüsselt und nur lokal gespeichert – z. B. in der Dateien-App. Es gibt keinen Cloud-Upload."
      >
        <ListRow icon={Download} iconClassName="bg-[#2f8f5b]" label="Backup erstellen" trailing={phase6} disabled />
        <ListRow icon={Upload} iconClassName="bg-[#2f8f5b]" label="Backup wiederherstellen" trailing={phase6} disabled />
        <ListRow
          icon={Archive}
          iconClassName="bg-[#2f8f5b]"
          label="Letztes Backup"
          detail={settings?.lastBackupAt ? formatRelative(settings.lastBackupAt) : 'Noch keins'}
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

      <ConfirmSheet
        open={confirm === 'deleteAll'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          await deleteAllData();
          setPreference('system');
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
