import { useState } from 'react';
import { useNavigate } from 'react-router';
import { NavBar, NavTextButton } from '@/components/ui/NavBar';
import { FormSection } from '@/components/form/FormFields';
import { PasswordField } from '@/components/security/PasswordField';
import { Button } from '@/components/ui/Button';
import { changePassword, changePin, SecretError } from '@/security/vault';
import { formatWait, remainingLockMs } from '@/security/lockout';
import { validateBackupPassword, validatePin } from '@/security/passwordPolicy';
import { useVault } from '@/security/useVault';

function errorMessage(err: unknown): string {
  if (err instanceof SecretError) {
    const wait = remainingLockMs(err.lockout, Date.now());
    return wait > 0 ? `Falsches Passwort. Nächster Versuch in ${formatWait(wait)}.` : 'Das aktuelle Passwort ist falsch.';
  }
  return err instanceof Error ? err.message : 'Ändern fehlgeschlagen.';
}

/** Set, change or remove the PIN (removing = "Hoher Schutz"). Always requires the password. */
export function ChangePinPage() {
  const navigate = useNavigate();
  const { hasPin } = useVault();
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [pinRepeat, setPinRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (newPin: string | null) => {
    if (newPin !== null) {
      const e = validatePin(newPin) ?? (newPin !== pinRepeat ? 'Die PINs stimmen nicht überein.' : null);
      if (e) return setError(e);
    }
    setBusy(true);
    setError(null);
    try {
      await changePin(password, newPin);
      void navigate('/einstellungen', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  const pinInput = (label: string, value: string, onChange: (v: string) => void) => (
    <div className="relative px-4 pb-2 pt-2.5 after:absolute after:inset-x-4 after:bottom-0 after:h-px after:bg-separator last:after:hidden">
      <label className="block text-[13px] font-medium text-muted">
        {label}
        <input
          type="password"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          maxLength={12}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
          className="block w-full bg-transparent py-1 text-[17px] tracking-[0.3em] text-text outline-none"
        />
      </label>
    </div>
  );

  return (
    <>
      <NavBar
        title={hasPin ? 'PIN ändern' : 'PIN einrichten'}
        left={<NavTextButton onClick={() => navigate('/einstellungen', { replace: true })}>Abbrechen</NavTextButton>}
        right={<NavTextButton bold disabled={busy || !password} onClick={() => run(pin)}>Sichern</NavTextButton>}
      />
      <div className="pt-2">
        <FormSection footer="Zur Bestätigung wird dein Passwort benötigt.">
          <PasswordField label="Aktuelles Passwort" value={password} onChange={setPassword} autoComplete="current-password" autoFocus />
        </FormSection>
        <FormSection title="Neue PIN" footer="6 bis 12 Ziffern, keine einfachen Folgen.">
          {pinInput('Neue PIN', pin, setPin)}
          {pinInput('PIN wiederholen', pinRepeat, setPinRepeat)}
        </FormSection>
        {error && <p role="alert" className="mb-4 rounded-2xl bg-danger/12 px-4 py-3 text-[15px] text-danger">{error}</p>}
        {hasPin && (
          <FormSection footer="Ohne PIN wird beim Entsperren immer das Passwort verlangt („Hoher Schutz“). Das schützt auch gegen Angriffe auf den Gerätespeicher.">
            <Button variant="ghost" className="w-full justify-start rounded-none px-4" disabled={busy || !password} onClick={() => run(null)}>
              PIN entfernen – nur Passwort verwenden
            </Button>
          </FormSection>
        )}
      </div>
    </>
  );
}

export function ChangePasswordPage() {
  const navigate = useNavigate();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const e = validateBackupPassword(next) ?? (next !== repeat ? 'Die Passwörter stimmen nicht überein.' : null);
    if (e) return setError(e);
    setBusy(true);
    setError(null);
    try {
      await changePassword(current, next);
      void navigate('/einstellungen', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <>
      <NavBar
        title="Passwort ändern"
        left={<NavTextButton onClick={() => navigate('/einstellungen', { replace: true })}>Abbrechen</NavTextButton>}
        right={<NavTextButton bold disabled={busy || !current} onClick={save}>Sichern</NavTextButton>}
      />
      <div className="pt-2">
        <FormSection>
          <PasswordField label="Aktuelles Passwort" value={current} onChange={setCurrent} autoComplete="current-password" autoFocus />
        </FormSection>
        <FormSection footer="Mindestens 12 Zeichen. Bestehende Backups behalten ihr eigenes Passwort.">
          <PasswordField label="Neues Passwort" value={next} onChange={setNext} autoComplete="new-password" showStrength />
          <PasswordField label="Neues Passwort wiederholen" value={repeat} onChange={setRepeat} autoComplete="new-password" onEnter={save} />
        </FormSection>
        {error && <p role="alert" className="rounded-2xl bg-danger/12 px-4 py-3 text-[15px] text-danger">{error}</p>}
      </div>
    </>
  );
}
