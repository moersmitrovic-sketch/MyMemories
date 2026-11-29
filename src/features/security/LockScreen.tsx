import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { PinPad } from '@/components/security/PinPad';
import { PasswordField } from '@/components/security/PasswordField';
import { Button } from '@/components/ui/Button';
import { formatWait, remainingLockMs } from '@/security/lockout';
import { SecretError, unlock, type SecretKind } from '@/security/vault';
import { useVault } from '@/security/useVault';
import { cn } from '@/lib/cn';

/** Full screen lock. Nothing of the app is rendered (or decrypted) while it is shown. */
export function LockScreen() {
  const vault = useVault();
  const pinAvailable = vault.hasPin && !vault.lockout.pinBlocked;
  const [mode, setMode] = useState<SecretKind>(pinAvailable ? 'pin' : 'password');
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const wait = remainingLockMs(vault.lockout, now);
  const activeMode = pinAvailable ? mode : 'password';

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [wait]);

  const submit = async () => {
    if (busy || !secret || wait > 0) return;
    setBusy(true);
    setError(null);
    try {
      await unlock(activeMode, secret, ({ done, total }) => setProgress(`Daten werden verschlüsselt … ${Math.round((done / Math.max(total, 1)) * 100)} %`));
    } catch (err) {
      setSecret('');
      setShake((s) => s + 1);
      setNow(Date.now());
      if (err instanceof SecretError) {
        const left = remainingLockMs(err.lockout, Date.now());
        setError(
          err.reason === 'pin-blocked'
            ? 'Zu viele Fehlversuche. Bitte mit dem Passwort entsperren.'
            : left > 0
              ? `Falsch. Nächster Versuch in ${formatWait(left)}.`
              : activeMode === 'pin'
                ? 'Falsche PIN.'
                : 'Falsches Passwort.',
        );
        if (err.reason === 'pin-blocked') setMode('password');
      } else {
        setError('Entsperren fehlgeschlagen.');
      }
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center overflow-y-auto bg-[#0b0b0d] px-6 pb-safe pt-safe text-white">
      <div className="flex w-full max-w-sm flex-1 flex-col items-center justify-center py-8">
        <div className="mb-5 flex h-16 w-16 items-center justify-center overflow-hidden rounded-[18px] shadow-float">
          <img src="./favicon.svg" alt="" className="h-full w-full" />
        </div>
        <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-tight">
          <Lock className="h-5 w-5" /> MyMemories ist gesperrt
        </h1>
        <p className={cn('mt-2 min-h-[22px] text-center text-[15px]', error ? 'text-[#ff6b6b]' : 'text-white/60')} role="alert">
          {wait > 0 ? `Zu viele Fehlversuche – bitte ${formatWait(wait)} warten.` : (progress ?? error ?? (activeMode === 'pin' ? 'PIN eingeben' : 'Passwort eingeben'))}
        </p>

        <div className="mt-8 w-full">
          {activeMode === 'pin' ? (
            <PinPad key={shake} value={secret} onChange={setSecret} onSubmit={submit} disabled={busy || wait > 0} error={shake > 0} dark />
          ) : (
            <div className={cn('space-y-4', shake > 0 && 'animate-shake')} key={shake}>
              <div className="overflow-hidden rounded-2xl bg-white/10 [&_input]:text-white [&_label]:text-white/60">
                <PasswordField label="Passwort" value={secret} onChange={setSecret} autoComplete="current-password" autoFocus onEnter={submit} />
              </div>
              <Button size="lg" onClick={submit} disabled={busy || !secret || wait > 0}>
                {busy ? 'Wird entsperrt …' : 'Entsperren'}
              </Button>
            </div>
          )}
        </div>

        {pinAvailable && (
          <button
            type="button"
            onClick={() => {
              setMode(activeMode === 'pin' ? 'password' : 'pin');
              setSecret('');
              setError(null);
            }}
            className="mt-8 py-2 text-[15px] font-medium text-white/80 active:opacity-60"
          >
            {activeMode === 'pin' ? 'Mit Passwort entsperren' : 'Mit PIN entsperren'}
          </button>
        )}
        {busy && activeMode === 'pin' && <p className="mt-4 text-[13px] text-white/50">Wird entsperrt …</p>}
      </div>
    </div>
  );
}
