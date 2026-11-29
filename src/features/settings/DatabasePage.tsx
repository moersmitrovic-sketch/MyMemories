import { useLiveQuery } from 'dexie-react-hooks';
import { BackHeader } from '@/components/ui/BackHeader';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { getDatabaseInfo, getStorageInfo } from '@/services/dataManagement';
import { formatBytes, formatNumber } from '@/lib/format';
import { getCodec } from '@/security/codec';

const TABLE_LABELS: Record<string, string> = {
  projects: 'Projekte',
  persons: 'Personen',
  memberships: 'Projektzuordnungen',
  experiences: 'Erlebnisse',
  experiencePersons: 'Erlebnis-Personen',
  templates: 'Vorlagen',
  photos: 'Fotos',
  photoBlobs: 'Foto-Originale',
  meta: 'Einstellungen & Metadaten',
};

export function DatabasePage() {
  const info = useLiveQuery(getDatabaseInfo, []);
  const storage = useLiveQuery(getStorageInfo, []);

  return (
    <>
      <BackHeader backLabel="Einstellungen" fallback="/einstellungen" />
      <h1 className="pb-5 pt-1 text-[28px] font-bold tracking-tight">Datenbank</h1>
      <ListGroup title="Allgemein">
        <ListRow label="Speicherort" detail="IndexedDB (lokal)" />
        <ListRow label="Schema-Version" detail={info ? `v${info.schemaVersion}` : '–'} />
        <ListRow label="Verschlüsselung" detail={getCodec().encrypting ? 'AES-256-GCM' : 'Noch nicht aktiv'} />
        <ListRow label="Belegt" detail={storage?.usage != null ? formatBytes(storage.usage) : '–'} />
        <ListRow label="Verfügbar (geschätzt)" detail={storage?.quota != null ? formatBytes(storage.quota) : '–'} />
      </ListGroup>
      <ListGroup title="Datensätze">
        {info?.tables.map((table) => (
          <ListRow key={table.name} label={TABLE_LABELS[table.name] ?? table.name} detail={formatNumber(table.count)} />
        ))}
      </ListGroup>
    </>
  );
}
