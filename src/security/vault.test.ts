import { changePassword, changePin, getVaultState, initVault, lockVault, SecretError, setupProtection, unlock, validateSetup, verifyPassword } from './vault';
import { delayAfter, formatWait, INITIAL_LOCKOUT, registerFailure, remainingLockMs } from './lockout';
import { getCodec } from './codec';
import { countUnencrypted } from '@/db/reencrypt';
import { db } from '@/db/database';
import { deleteAllData } from '@/services/dataManagement';
import { loadDemoData } from '@/services/demo/demoData';
import { listPersons } from '@/db/repositories/persons';
import { loadPhotoData } from '@/db/repositories/photos';

const PIN = '482915';
const PASSWORD = 'Sonne-Berg-Kaffee-Fluss';

beforeEach(async () => {
  await deleteAllData();
  await initVault();
});

describe('lockout policy', () => {
  it('allows four free attempts, then increasing delays and finally blocks the PIN', () => {
    expect([1, 4, 5, 6, 7, 9, 20].map(delayAfter)).toEqual([0, 0, 30_000, 60_000, 300_000, 3_600_000, 3_600_000]);
    let s = INITIAL_LOCKOUT;
    for (let i = 0; i < 10; i++) s = registerFailure(s, 1000);
    expect(s).toMatchObject({ failedAttempts: 10, pinBlocked: true });
    expect(remainingLockMs(s, 1000)).toBe(3_600_000);
    expect(formatWait(30_000)).toBe('30 Sekunden');
    expect(formatWait(300_000)).toBe('5 Minuten');
  });
});

describe('setup validation', () => {
  it('requires a valid PIN and a strong, repeated password', () => {
    expect(validateSetup('1234', PASSWORD, PASSWORD)).toMatch(/mindestens 6/);
    expect(validateSetup(PIN, 'kurz', 'kurz')).toMatch(/mindestens 12/);
    expect(validateSetup(PIN, PASSWORD, `${PASSWORD}x`)).toMatch(/stimmen nicht/);
    expect(validateSetup(null, PASSWORD, PASSWORD)).toBeNull();
    expect(validateSetup(PIN, PASSWORD, PASSWORD)).toBeNull();
  });
});

describe('vault', () => {
  it('encrypts all existing data on setup and stores no secret in clear text', async () => {
    await loadDemoData();
    expect(await countUnencrypted()).toBeGreaterThan(0);
    const progress: number[] = [];
    await setupProtection(PIN, PASSWORD, (p) => progress.push(p.done));
    expect(progress.length).toBeGreaterThan(50);
    expect(await countUnencrypted()).toBe(0);
    expect(getVaultState()).toMatchObject({ status: 'unlocked', hasPin: true });

    const raw = JSON.stringify(await db.meta.toArray(), (_k, v) => (v instanceof Uint8Array || v instanceof ArrayBuffer ? '[bytes]' : v));
    expect(raw).not.toContain(PIN);
    expect(raw).not.toContain(PASSWORD);
    const person = await db.persons.toCollection().first();
    expect(JSON.stringify(person)).not.toMatch(/Synthetischer Testdatensatz/);
    expect((await listPersons()).length).toBe(26);
  });

  it('locks, rejects wrong secrets and unlocks with PIN or password', async () => {
    await loadDemoData();
    await setupProtection(PIN, PASSWORD);
    const photo = await db.photos.toCollection().first();
    lockVault();
    await initVault();
    expect(getVaultState().status).toBe('locked');
    expect(getCodec().encrypting).toBe(false);
    await expect(listPersons()).rejects.toThrow(/gesperrt/);
    await expect(loadPhotoData(photo!.id, 'thumbnail')).rejects.toThrow(/gesperrt/);

    await expect(unlock('pin', '000000')).rejects.toBeInstanceOf(SecretError);
    expect(getVaultState().lockout.failedAttempts).toBe(1);
    await unlock('pin', PIN);
    expect(getVaultState()).toMatchObject({ status: 'unlocked', lockout: { failedAttempts: 0 } });
    expect((await listPersons()).length).toBe(26);

    lockVault();
    await unlock('password', PASSWORD);
    expect((await loadPhotoData(photo!.id, 'full'))?.data.byteLength).toBeGreaterThan(100);
  });

  it('enforces the lockout and blocks the PIN after ten failures', async () => {
    await setupProtection(PIN, PASSWORD);
    lockVault();
    for (let i = 0; i < 5; i++) await expect(unlock('pin', '111112')).rejects.toBeInstanceOf(SecretError);
    // Delay active now – even the correct PIN is rejected.
    await expect(unlock('pin', PIN)).rejects.toMatchObject({ reason: 'locked' });
    await db.meta.put({ key: 'lockout', value: { failedAttempts: 10, lockedUntil: 0, pinBlocked: true } });
    await initVault();
    await expect(unlock('pin', PIN)).rejects.toMatchObject({ reason: 'pin-blocked' });
    await unlock('password', PASSWORD);
    expect(getVaultState().lockout.pinBlocked).toBe(false);
  });

  it('changes PIN and password and supports password-only mode', async () => {
    await setupProtection(PIN, PASSWORD);
    await expect(changePin('falsches Passwort!!', '739164')).rejects.toBeInstanceOf(SecretError);
    await changePin(PASSWORD, '739164');
    lockVault();
    await expect(unlock('pin', PIN)).rejects.toBeInstanceOf(SecretError);
    await unlock('pin', '739164');

    await changePassword(PASSWORD, 'Neues-Langes-Passwort-2026');
    expect(await verifyPassword(PASSWORD)).toBe(false);
    expect(await verifyPassword('Neues-Langes-Passwort-2026')).toBe(true);

    await changePin('Neues-Langes-Passwort-2026', null);
    expect(getVaultState().hasPin).toBe(false);
    lockVault();
    await expect(unlock('pin', '739164')).rejects.toMatchObject({ reason: 'no-pin' });
    await unlock('password', 'Neues-Langes-Passwort-2026');
  });

  it('resumes an interrupted encryption on the next unlock', async () => {
    await setupProtection(null, PASSWORD);
    lockVault();
    // Simulate unencrypted records written by an interrupted migration / older version.
    const config = (await db.meta.get('security'))!.value as Record<string, unknown>;
    await db.meta.put({ key: 'security', value: { ...config, encryptionComplete: false } });
    await db.persons.add({ id: 'legacy', createdAt: 0, updatedAt: 0, payload: { enc: 'none', data: { firstName: 'Alt' } as never } });
    await initVault();
    await unlock('password', PASSWORD);
    expect(await countUnencrypted()).toBe(0);
    expect((await listPersons()).map((p) => p.firstName)).toContain('Alt');
  });
});
