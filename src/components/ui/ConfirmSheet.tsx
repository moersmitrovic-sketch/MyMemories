import { useState } from 'react';
import { Sheet } from './Sheet';
import { Button } from './Button';

interface ConfirmSheetProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  title: string;
  description: string;
  confirmLabel: string;
  /** If set, the user has to type this word to enable the destructive action. */
  confirmPhrase?: string;
  destructive?: boolean;
}

export function ConfirmSheet({ open, onClose, onConfirm, title, description, confirmLabel, confirmPhrase, destructive }: ConfirmSheetProps) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const enabled = !confirmPhrase || typed.trim() === confirmPhrase;

  const close = () => {
    setTyped('');
    onClose();
  };

  return (
    <Sheet open={open} onClose={close} title={title} description={description}>
      {confirmPhrase && (
        <label className="mb-4 block">
          <span className="mb-1.5 block text-[13px] text-muted">
            Zur Bestätigung „{confirmPhrase}“ eingeben
          </span>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoCapitalize="characters"
            autoComplete="off"
            className="h-12 w-full rounded-xl bg-surface px-4 text-[17px] outline-none ring-accent focus:ring-2"
          />
        </label>
      )}
      <div className="flex flex-col gap-2">
        <Button
          size="lg"
          variant={destructive ? 'danger' : 'primary'}
          disabled={!enabled || busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
              close();
            } finally {
              setBusy(false);
            }
          }}
        >
          {confirmLabel}
        </Button>
        <Button size="lg" variant="secondary" onClick={close}>
          Abbrechen
        </Button>
      </div>
    </Sheet>
  );
}
