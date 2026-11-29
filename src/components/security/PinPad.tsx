import { Delete } from 'lucide-react';
import { cn } from '@/lib/cn';
import { PIN_MAX_LENGTH } from '@/security/passwordPolicy';

interface PinPadProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  disabled?: boolean;
  /** Number of dots to show (at least 6, grows with input) */
  error?: boolean;
  dark?: boolean;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** iOS style numeric keypad with dot indicator. The PIN length is not revealed in advance. */
export function PinPad({ value, onChange, onSubmit, disabled, error, dark }: PinPadProps) {
  const dots = Math.max(6, value.length);
  const press = (digit: string) => !disabled && value.length < PIN_MAX_LENGTH && onChange(value + digit);
  const keyClass = cn(
    'flex h-[76px] w-[76px] items-center justify-center rounded-full text-[32px] font-normal tabular transition-colors disabled:opacity-40',
    dark ? 'bg-white/12 text-white active:bg-white/30' : 'bg-fill text-text active:bg-fill-strong',
  );
  return (
    <div className="flex flex-col items-center">
      <div className={cn('mb-10 flex h-4 gap-4', error && 'animate-shake')} role="status" aria-live="polite" aria-label={`${value.length} Ziffern eingegeben`}>
        {Array.from({ length: dots }, (_, i) => (
          <span
            key={i}
            className={cn(
              'h-3.5 w-3.5 rounded-full border-2 transition-colors',
              dark ? 'border-white/80' : 'border-text/70',
              i < value.length && (dark ? 'bg-white' : 'bg-text'),
            )}
          />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-x-6 gap-y-4">
        {KEYS.map((k) => (
          <button key={k} type="button" className={keyClass} onClick={() => press(k)} disabled={disabled} aria-label={k}>
            {k}
          </button>
        ))}
        <button
          type="button"
          onClick={onSubmit}
          disabled={disabled || value.length < 6}
          className={cn('h-[76px] w-[76px] rounded-full text-[17px] font-semibold disabled:opacity-30', dark ? 'text-white' : 'text-accent')}
        >
          OK
        </button>
        <button type="button" className={keyClass} onClick={() => press('0')} disabled={disabled} aria-label="0">
          0
        </button>
        <button
          type="button"
          onClick={() => onChange(value.slice(0, -1))}
          disabled={disabled || !value}
          aria-label="Letzte Ziffer löschen"
          className={cn('flex h-[76px] w-[76px] items-center justify-center rounded-full disabled:opacity-30', dark ? 'text-white' : 'text-text')}
        >
          <Delete className="h-7 w-7" strokeWidth={1.6} />
        </button>
      </div>
    </div>
  );
}
