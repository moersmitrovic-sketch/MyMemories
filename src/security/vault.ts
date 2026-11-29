/**
 * Key management ("vault") – see SECURITY.md → Schlüsselkonzept.
 *
 * A random data encryption key (DEK) encrypts all content. It is stored only in wrapped form:
 * once wrapped with a key derived from the PIN (optional) and once with a key derived from the
 * password. Neither PIN, password nor DEK are ever stored in clear text. While unlocked, the DEK
 * exists only in memory as a non-extractable CryptoKey inside the payload codec.
 */
import { getMeta, setMeta } from '@/db/repositories/meta';
import { encryptAllRecords, type ReencryptProgress } from '@/db/reencrypt';
import { createKdfParams, deriveKey, generateDataKey, unwrapDataKey, wrapDataKey, type EncryptedBytes, type KdfParams } from './crypto';
import { getCodec, setCodecKey } from './codec';
import { INITIAL_LOCKOUT, registerFailure, remainingLockMs, type LockoutState } from './lockout';
import { validateBackupPassword, validatePin } from './passwordPolicy';

export const SECURITY_META_KEY = 'security';
export const LOCKOUT_META_KEY = 'lockout';

interface StoredSecret {
  kdf: KdfParams;
  wrapped: EncryptedBytes;
}

export interface SecurityConfig {
  version: 1;
  createdAt: number;
  /** null = "Hoher Schutz": unlocking requires the password */
  pin: StoredSecret | null;
  password: StoredSecret;
  /** False while existing data is still being encrypted (resumed after the next unlock). */
  encryptionComplete: boolean;
}

export type VaultStatus = 'loading' | 'unprotected' | 'locked' | 'unlocked';
export type SecretKind = 'pin' | 'password';

export interface VaultState {
  status: VaultStatus;
  hasPin: boolean;
  lockout: LockoutState;
}

export class SecretError extends Error {
  constructor(
    public readonly reason: 'wrong' | 'locked' | 'pin-blocked' | 'no-pin',
    public readonly lockout: LockoutState,
  ) {
    super(reason === 'wrong' ? 'Falsche Eingabe' : 'Entsperren derzeit nicht möglich');
    this.name = 'SecretError';
  }
}

// ---------------------------------------------------------------------------
// Observable state (used with useSyncExternalStore)
// ---------------------------------------------------------------------------

let state: VaultState = { status: 'loading', hasPin: false, lockout: INITIAL_LOCKOUT };
const listeners = new Set<() => void>();

function setState(patch: Partial<VaultState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function getVaultState(): VaultState {
  return state;
}

export function subscribeVault(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// ---------------------------------------------------------------------------

async function loadConfig(): Promise<SecurityConfig | undefined> {
  return getMeta<SecurityConfig>(SECURITY_META_KEY);
}

async function loadLockout(): Promise<LockoutState> {
  return { ...INITIAL_LOCKOUT, ...(await getMeta<LockoutState>(LOCKOUT_META_KEY)) };
}

async function saveLockout(lockout: LockoutState) {
  await setMeta(LOCKOUT_META_KEY, lockout);
  setState({ lockout });
}

async function wrapWith(secret: string, dataKey: CryptoKey): Promise<StoredSecret> {
  const kdf = createKdfParams();
  return { kdf, wrapped: await wrapDataKey(dataKey, await deriveKey(secret, kdf)) };
}

async function unwrapWith(secret: string, stored: StoredSecret, extractable = false): Promise<CryptoKey | null> {
  try {
    return await unwrapDataKey(stored.wrapped, await deriveKey(secret, stored.kdf), extractable);
  } catch {
    return null; // AES-GCM authentication failed → wrong secret
  }
}

/** Reads the stored configuration at app start. The app always starts locked. */
export async function initVault(): Promise<VaultState> {
  setCodecKey(null);
  const [config, lockout] = await Promise.all([loadConfig(), loadLockout()]);
  setState({ status: config ? 'locked' : 'unprotected', hasPin: Boolean(config?.pin), lockout });
  return state;
}

export function validateSetup(pin: string | null, password: string, passwordRepeat: string): string | null {
  if (pin !== null) {
    const pinError = validatePin(pin);
    if (pinError) return pinError;
  }
  const passwordError = validateBackupPassword(password);
  if (passwordError) return passwordError;
  if (password !== passwordRepeat) return 'Die Passwörter stimmen nicht überein.';
  if (pin !== null && password === pin) return 'Passwort und PIN müssen sich unterscheiden.';
  return null;
}

/**
 * First-time setup: creates the data key, stores it wrapped with PIN and password and
 * encrypts all existing records.
 */
export async function setupProtection(pin: string | null, password: string, onProgress?: (p: ReencryptProgress) => void): Promise<void> {
  if (await loadConfig()) throw new Error('Schutz ist bereits eingerichtet');
  const dataKey = await generateDataKey();
  const passwordSecret = await wrapWith(password, dataKey);
  const config: SecurityConfig = {
    version: 1,
    createdAt: Date.now(),
    pin: pin ? await wrapWith(pin, dataKey) : null,
    password: passwordSecret,
    encryptionComplete: false,
  };
  await setMeta(SECURITY_META_KEY, config);
  // Work with a non-extractable copy from now on.
  const key = await unwrapWith(password, passwordSecret);
  if (!key) throw new Error('Schlüssel konnte nicht geprüft werden');
  setCodecKey(key);
  setState({ status: 'unlocked', hasPin: Boolean(config.pin), lockout: INITIAL_LOCKOUT });
  await finishEncryption(config, onProgress);
}

async function finishEncryption(config: SecurityConfig, onProgress?: (p: ReencryptProgress) => void) {
  if (config.encryptionComplete) return;
  await encryptAllRecords(getCodec(), onProgress);
  await setMeta(SECURITY_META_KEY, { ...config, encryptionComplete: true });
}

/** Unlocks the app. Throws SecretError on wrong input or active lockout. */
export async function unlock(kind: SecretKind, secret: string, onProgress?: (p: ReencryptProgress) => void): Promise<void> {
  const [config, lockout] = await Promise.all([loadConfig(), loadLockout()]);
  if (!config) throw new Error('Kein Schutz eingerichtet');
  const now = Date.now();
  if (remainingLockMs(lockout, now) > 0) throw new SecretError('locked', lockout);
  if (kind === 'pin' && !config.pin) throw new SecretError('no-pin', lockout);
  if (kind === 'pin' && lockout.pinBlocked) throw new SecretError('pin-blocked', lockout);

  const key = await unwrapWith(secret, kind === 'pin' ? config.pin! : config.password);
  if (!key) {
    const next = registerFailure(lockout, Date.now());
    await saveLockout(next);
    throw new SecretError('wrong', next);
  }
  await saveLockout(INITIAL_LOCKOUT);
  setCodecKey(key);
  setState({ status: 'unlocked', hasPin: Boolean(config.pin) });
  await finishEncryption(config, onProgress);
}

/** Removes the key from memory. The UI reloads afterwards to discard all decrypted state. */
export function lockVault(): void {
  setCodecKey(null);
  if (state.status === 'unlocked') setState({ status: 'locked' });
}

/** Verifies a secret and returns a temporarily extractable data key for re-wrapping. */
async function reauthenticate(kind: SecretKind, secret: string): Promise<{ config: SecurityConfig; dataKey: CryptoKey }> {
  const [config, lockout] = await Promise.all([loadConfig(), loadLockout()]);
  if (!config) throw new Error('Kein Schutz eingerichtet');
  if (remainingLockMs(lockout, Date.now()) > 0) throw new SecretError('locked', lockout);
  const stored = kind === 'pin' ? config.pin : config.password;
  if (!stored) throw new SecretError('no-pin', lockout);
  const dataKey = await unwrapWith(secret, stored, true);
  if (!dataKey) {
    const next = registerFailure(lockout, Date.now());
    await saveLockout(next);
    throw new SecretError('wrong', next);
  }
  await saveLockout(INITIAL_LOCKOUT);
  return { config, dataKey };
}

/** Sets, changes or removes (newPin = null → "Hoher Schutz") the PIN. Requires the password. */
export async function changePin(password: string, newPin: string | null): Promise<void> {
  if (newPin !== null) {
    const error = validatePin(newPin);
    if (error) throw new Error(error);
  }
  const { config, dataKey } = await reauthenticate('password', password);
  const pin = newPin ? await wrapWith(newPin, dataKey) : null;
  await setMeta(SECURITY_META_KEY, { ...config, pin });
  await saveLockout(INITIAL_LOCKOUT);
  setState({ hasPin: Boolean(pin) });
}

/** Changes the password. Requires the current password. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const error = validateBackupPassword(newPassword);
  if (error) throw new Error(error);
  const { config, dataKey } = await reauthenticate('password', currentPassword);
  await setMeta(SECURITY_META_KEY, { ...config, password: await wrapWith(newPassword, dataKey) });
}

/** Verifies the password without changing anything (e.g. before sensitive actions). */
export async function verifyPassword(password: string): Promise<boolean> {
  try {
    await reauthenticate('password', password);
    return true;
  } catch (error) {
    if (error instanceof SecretError && error.reason === 'wrong') return false;
    throw error;
  }
}

/** Called after all data was deleted. */
export function resetVault(): void {
  setCodecKey(null);
  setState({ status: 'unprotected', hasPin: false, lockout: INITIAL_LOCKOUT });
}
