import { useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Archive, ChevronRight, ShieldAlert } from 'lucide-react';
import { getSettings } from '@/db/repositories/meta';
import { useVault } from '@/security/useVault';

const BACKUP_REMINDER_DAYS = 30;

/**
 * Dashboard hint: asks to set up encryption while the data is unprotected,
 * afterwards reminds (quietly, no notification) to create a backup every 30 days.
 */
export function SecurityBanner() {
  const { status } = useVault();
  const settings = useLiveQuery(getSettings, []);
  const [now] = useState(() => Date.now());

  if (status === 'unprotected') {
    return (
      <Link to="/einstellungen/sicherheit/einrichten" className="mb-4 flex items-center gap-3 rounded-2xl bg-warning/12 px-4 py-3 text-[13px] leading-snug active:opacity-70">
        <ShieldAlert className="h-5 w-5 shrink-0 text-warning" strokeWidth={2.2} />
        <p className="flex-1">
          <span className="font-semibold">Noch nicht verschlüsselt.</span>{' '}
          <span className="text-muted">Richte PIN und Verschlüsselung ein, bevor du echte Daten speicherst.</span>
        </p>
        <ChevronRight className="h-4 w-4 shrink-0 text-subtle" strokeWidth={2.5} />
      </Link>
    );
  }
  if (!settings) return null;
  const lastBackup = settings.lastBackupAt;
  if (lastBackup && now - lastBackup < BACKUP_REMINDER_DAYS * 86_400_000) return null;
  return (
    <Link to="/einstellungen/backup" className="mb-4 flex items-center gap-3 rounded-2xl bg-fill px-4 py-3 text-[13px] leading-snug active:opacity-70">
      <Archive className="h-5 w-5 shrink-0 text-muted" strokeWidth={2.2} />
      <p className="flex-1">
        <span className="font-semibold">{lastBackup ? 'Zeit für ein neues Backup.' : 'Noch kein Backup.'}</span>{' '}
        <span className="text-muted">Sichere deine Erinnerungen verschlüsselt in der Dateien-App.</span>
      </p>
      <ChevronRight className="h-4 w-4 shrink-0 text-subtle" strokeWidth={2.5} />
    </Link>
  );
}
