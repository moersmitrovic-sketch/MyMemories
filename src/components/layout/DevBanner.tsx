import { FlaskConical } from 'lucide-react';

/**
 * Shown until the security features (PIN, encryption, backup – phase 6) are complete.
 * Reminds the user to work with synthetic test data only.
 */
export function DevBanner() {
  return (
    <div className="mb-4 flex items-start gap-3 rounded-2xl bg-warning/12 px-4 py-3 text-[13px] leading-snug text-text">
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-warning" strokeWidth={2.2} />
      <p>
        <span className="font-semibold">Entwicklungsversion.</span>{' '}
        <span className="text-muted">
          Verschlüsselung und PIN-Schutz folgen in Phase 6 – bis dahin bitte nur synthetische Testdaten verwenden.
        </span>
      </p>
    </div>
  );
}
