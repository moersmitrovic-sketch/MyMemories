/**
 * Password / PIN policies. A short PIN cannot provide strong cryptographic protection on its own
 * (10^6 combinations are brute-forced offline within seconds). Therefore:
 * - The PIN is only a convenience lock for everyday use (see SECURITY.md).
 * - Encrypted backups always require a strong password.
 */

export const PIN_MIN_LENGTH = 6;
export const PIN_MAX_LENGTH = 12;
export const BACKUP_PASSWORD_MIN_LENGTH = 12;

export function validatePin(pin: string): string | null {
  if (!/^\d+$/.test(pin)) return 'Die PIN darf nur Ziffern enthalten.';
  if (pin.length < PIN_MIN_LENGTH) return `Die PIN muss mindestens ${PIN_MIN_LENGTH} Ziffern lang sein.`;
  if (pin.length > PIN_MAX_LENGTH) return `Die PIN darf höchstens ${PIN_MAX_LENGTH} Ziffern lang sein.`;
  if (/^(\d)\1+$/.test(pin)) return 'Die PIN darf nicht aus einer einzigen wiederholten Ziffer bestehen.';
  if ('01234567890'.includes(pin) || '09876543210'.includes(pin)) return 'Bitte keine einfache Zahlenfolge verwenden.';
  return null;
}

export type PasswordStrength = 'weak' | 'fair' | 'strong';

export function estimatePasswordStrength(password: string): PasswordStrength {
  let classes = 0;
  if (/[a-z]/.test(password)) classes++;
  if (/[A-Z]/.test(password)) classes++;
  if (/\d/.test(password)) classes++;
  if (/[^a-zA-Z\d]/.test(password)) classes++;
  const words = password.trim().split(/[\s\-_.]+/).filter((w) => w.length >= 3).length;
  if (password.length >= 20 || (password.length >= 16 && (classes >= 3 || words >= 4))) return 'strong';
  if (password.length >= BACKUP_PASSWORD_MIN_LENGTH && classes >= 2) return 'fair';
  return 'weak';
}

export function validateBackupPassword(password: string): string | null {
  if (password.length < BACKUP_PASSWORD_MIN_LENGTH) {
    return `Das Backup-Passwort muss mindestens ${BACKUP_PASSWORD_MIN_LENGTH} Zeichen lang sein.`;
  }
  if (estimatePasswordStrength(password) === 'weak') {
    return 'Das Passwort ist zu schwach. Verwende z. B. eine Passphrase aus mehreren Wörtern.';
  }
  return null;
}
