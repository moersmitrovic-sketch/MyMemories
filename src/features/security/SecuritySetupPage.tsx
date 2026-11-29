import { useState } from 'react';
import { useNavigate } from 'react-router';
import { CheckCircle2, KeyRound, ShieldCheck } from 'lucide-react';
import { NavBar } from '@/components/ui/NavBar';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { FormSection } from '@/components/form/FormFields';
import { PinPad } from '@/components/security/PinPad';
import { PasswordField } from '@/components/security/PasswordField';
import { Switch } from '@/components/ui/Switch';
import { setupProtection, validateSetup } from '@/security/vault';
import { validatePin } from '@/security/passwordPolicy';
import { useVault } from '@/security/useVault';

type Step = 'intro' | 'pin' | 'pin-repeat' | 'password' | 'encrypting' | 'done';
type Mode = 'pin' | 'password-only';

export function SecuritySetupPage() {
  const navigate = useNavigate();
  const vault = useVault();
  const [step, setStep] = useState<Step>('intro');
  const [mode, setMode] = useState<Mode>('pin');
  const [pin, setPin] = useState('');
  const [pinRepeat, setPinRepeat] = useState('');
  const [password, setPassword] = useState('');
  const [passwordRepeat, setPasswordRepeat] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  if (vault.status === 'unlocked' && step !== 'encrypting' && step !== 'done') {
    return (
      <>
        <NavBar backLabel="Einstellungen" backTo="/einstellungen" />
        <Card className="mt-4 p-5 text-[15px] text-muted">Der Schutz ist bereits eingerichtet.</Card>
      </>
    );
  }

  const start = async () => {
    const validation = validateSetup(mode === 'pin' ? pin : null, password, passwordRepeat);
    if (validation) return setError(validation);
    if (!understood) return setError('Bitte bestätige, dass du dein Passwort sicher notiert hast.');
    setError(null);
    setStep('encrypting');
    try {
      await setupProtection(mode === 'pin' ? pin : null, password, ({ done, total }) => setProgress(Math.round((done / Math.max(total, 1)) * 100)));
      setStep('done');
    } catch {
      setError('Die Einrichtung ist fehlgeschlagen. Deine Daten sind unverändert lesbar; bitte erneut versuchen.');
      setStep('password');
    }
  };

  return (
    <>
      <NavBar backLabel="Einstellungen" backTo="/einstellungen" title="Schutz einrichten" />
      <div className="animate-fade-in pt-2">
        {step === 'intro' && (
          <div className="space-y-5">
            <div className="flex flex-col items-center px-4 pt-4 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/12 text-accent">
                <ShieldCheck className="h-8 w-8" />
              </div>
              <h1 className="text-[26px] font-bold tracking-tight">Daten verschlüsseln</h1>
              <p className="mt-2 text-[15px] leading-snug text-muted">
                Alle Personen, Erlebnisse, Notizen und Fotos werden mit AES-256 verschlüsselt. Ohne PIN oder Passwort sind sie nicht lesbar.
              </p>
            </div>
            <SegmentedControl<Mode>
              ariaLabel="Schutzstufe"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'pin', label: 'PIN + Passwort' },
                { value: 'password-only', label: 'Hoher Schutz' },
              ]}
            />
            <Card className="space-y-2 p-4 text-[15px] leading-snug">
              {mode === 'pin' ? (
                <>
                  <p><strong>PIN</strong> (mind. 6 Ziffern) für das tägliche Entsperren.</p>
                  <p><strong>Passwort</strong> (mind. 12 Zeichen) als Rückfallebene, nach zu vielen Fehlversuchen und für Änderungen.</p>
                  <p className="text-muted">
                    Eine PIN schützt gut vor neugierigen Blicken, aber nicht vor jemandem mit einer Kopie des Gerätespeichers.
                  </p>
                </>
              ) : (
                <>
                  <p>Entsperren nur mit einem <strong>langen Passwort</strong>.</p>
                  <p className="text-muted">Bietet auch gegen gezielte Angriffe auf den Gerätespeicher echten kryptografischen Schutz.</p>
                </>
              )}
            </Card>
            <Button size="lg" onClick={() => setStep(mode === 'pin' ? 'pin' : 'password')}>
              Weiter
            </Button>
          </div>
        )}

        {(step === 'pin' || step === 'pin-repeat') && (
          <div className="flex flex-col items-center pt-6">
            <KeyRound className="mb-3 h-8 w-8 text-accent" />
            <h1 className="text-[22px] font-bold tracking-tight">{step === 'pin' ? 'PIN festlegen' : 'PIN wiederholen'}</h1>
            <p className="mb-8 mt-1 min-h-[20px] text-center text-[15px] text-muted" role="alert">
              {error ?? '6 bis 12 Ziffern, keine einfachen Folgen.'}
            </p>
            {step === 'pin' ? (
              <PinPad
                key="pin"
                value={pin}
                onChange={(v) => {
                  setPin(v);
                  setError(null);
                }}
                onSubmit={() => {
                  const e = validatePin(pin);
                  if (e) return setError(e);
                  setStep('pin-repeat');
                }}
              />
            ) : (
              <PinPad
                key="repeat"
                value={pinRepeat}
                error={Boolean(error)}
                onChange={(v) => {
                  setPinRepeat(v);
                  setError(null);
                }}
                onSubmit={() => {
                  if (pinRepeat !== pin) {
                    setPinRepeat('');
                    return setError('Die PINs stimmen nicht überein.');
                  }
                  setStep('password');
                }}
              />
            )}
          </div>
        )}

        {step === 'password' && (
          <div>
            <h1 className="mb-1 px-1 text-[22px] font-bold tracking-tight">Passwort festlegen</h1>
            <p className="mb-5 px-1 text-[15px] leading-snug text-muted">
              Am besten eine Passphrase aus mehreren Wörtern, z. B. „Wolke-Tisch-Gitarre-Sommer“. Es gibt keine
              Wiederherstellung – notiere es an einem sicheren Ort (z. B. im Passwort-Manager).
            </p>
            <FormSection>
              <PasswordField label="Passwort" value={password} onChange={setPassword} autoComplete="new-password" showStrength autoFocus />
              <PasswordField label="Passwort wiederholen" value={passwordRepeat} onChange={setPasswordRepeat} autoComplete="new-password" onEnter={start} />
            </FormSection>
            <div className="mb-5 flex items-start gap-3 rounded-card bg-surface p-4 shadow-card">
              <p className="flex-1 text-[15px] leading-snug">
                Ich habe verstanden: Ohne PIN <em>und</em> Passwort sind meine Daten unwiderruflich verloren.
              </p>
              <Switch label="Verstanden" checked={understood} onChange={setUnderstood} />
            </div>
            {error && <p role="alert" className="mb-4 rounded-2xl bg-danger/12 px-4 py-3 text-[15px] text-danger">{error}</p>}
            <Button size="lg" onClick={start}>
              Verschlüsselung aktivieren
            </Button>
          </div>
        )}

        {step === 'encrypting' && (
          <Card className="mt-6 p-6 text-center">
            <ShieldCheck className="mx-auto mb-3 h-10 w-10 animate-pulse text-accent" />
            <p className="text-[17px] font-semibold">Daten werden verschlüsselt …</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-fill" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 text-[13px] text-muted">{progress} % – bitte die App geöffnet lassen.</p>
          </Card>
        )}

        {step === 'done' && (
          <div className="flex flex-col items-center px-4 pt-8 text-center">
            <CheckCircle2 className="mb-4 h-14 w-14 text-success" />
            <h1 className="text-[26px] font-bold tracking-tight">Geschützt</h1>
            <p className="mt-2 text-[15px] leading-snug text-muted">
              Alle Daten sind jetzt verschlüsselt. Erstelle als Nächstes ein verschlüsseltes Backup und speichere es in der Dateien-App.
            </p>
            <div className="mt-6 flex w-full flex-col gap-2">
              <Button size="lg" onClick={() => navigate('/einstellungen/backup', { replace: true })}>
                Backup erstellen
              </Button>
              <Button size="lg" variant="secondary" onClick={() => navigate('/einstellungen', { replace: true })}>
                Fertig
              </Button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
