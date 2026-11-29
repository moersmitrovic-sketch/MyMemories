import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { estimatePasswordStrength } from '@/security/passwordPolicy';
import { cn } from '@/lib/cn';

interface PasswordFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'new-password' | 'current-password';
  showStrength?: boolean;
  autoFocus?: boolean;
  onEnter?: () => void;
}

const STRENGTH = {
  weak: { label: 'Schwach', width: 'w-1/3', color: 'bg-danger' },
  fair: { label: 'Mittel', width: 'w-2/3', color: 'bg-warning' },
  strong: { label: 'Stark', width: 'w-full', color: 'bg-success' },
} as const;

/** Password input row with visibility toggle and optional strength indicator. */
export function PasswordField({ label, value, onChange, autoComplete, showStrength, autoFocus, onEnter }: PasswordFieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const strength = STRENGTH[estimatePasswordStrength(value)];
  return (
    <div className="relative px-4 pb-2 pt-2.5 after:absolute after:inset-x-4 after:bottom-0 after:h-px after:bg-separator last:after:hidden">
      <label htmlFor={id} className="block text-[13px] font-medium text-muted">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onEnter?.()}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoFocus={autoFocus}
          className="min-w-0 flex-1 bg-transparent py-1 text-[17px] outline-none"
        />
        <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Passwort verbergen' : 'Passwort anzeigen'} className="flex h-9 w-9 items-center justify-center text-muted">
          {visible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </div>
      {showStrength && value && (
        <div className="flex items-center gap-2 pb-1" aria-live="polite">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-fill">
            <div className={cn('h-full rounded-full transition-all', strength.width, strength.color)} />
          </div>
          <span className="w-14 text-right text-[12px] text-muted">{strength.label}</span>
        </div>
      )}
    </div>
  );
}
