import { BackupError, createBackup, openBackup, readBackupHeader, restoreBackup } from './backup';
import { deleteAllData } from './dataManagement';
import { loadDemoData } from './demo/demoData';
import { loadSearchData } from './search';
import { db } from '@/db/database';
import { getSettings, updateSettings } from '@/db/repositories/meta';
import { loadPhotoData } from '@/db/repositories/photos';
import { initVault, lockVault, setupProtection, unlock } from '@/security/vault';
import { countUnencrypted } from '@/db/reencrypt';
import { utf8Encode } from '@/security/encoding';

const BACKUP_PASSWORD = 'Backup-Passwort-Lang-2026';

async function snapshot() {
  const data = await loadSearchData();
  return {
    persons: data.persons.map((p) => `${p.firstName} ${p.lastName} ${p.countryCode}`).sort(),
    experiences: data.experiences.map((e) => `${e.title} ${e.date} ${e.personIds.length} ${JSON.stringify(e.customValues)}`).sort(),
    projects: data.projects.map((p) => p.name).sort(),
    memberships: data.memberships.length,
    templates: [...data.templates.values()].map((t) => t.fields.length).sort(),
  };
}

beforeEach(async () => {
  await deleteAllData();
  await initVault();
});

describe('backup', () => {
  it('round-trips all data including photos, templates and settings', async () => {
    await loadDemoData();
    await updateSettings({ autoLockMinutes: 15, challengeBasis: 'all' });
    const before = await snapshot();
    const photo = (await db.photos.toArray())[0]!;
    const photoBefore = new Uint8Array((await loadPhotoData(photo.id, 'full'))!.data);

    const { bytes, counts, fileName } = await createBackup(BACKUP_PASSWORD, new Date('2026-11-29T10:00:00Z'));
    expect(fileName).toBe('MyMemories-Backup-2026-11-29.mymemories');
    expect(counts).toMatchObject({ persons: 26, projects: 6 });
    // No personal content readable in the file
    expect(new TextDecoder().decode(bytes)).not.toMatch(/Synthetischer Testdatensatz|Freundeskreis/);
    expect(readBackupHeader(bytes)).toMatchObject({ format: 'mymemories-backup', version: 1, schemaVersion: 1 });

    await deleteAllData();
    await initVault();
    const parsed = await openBackup(bytes, BACKUP_PASSWORD);
    expect(parsed.archive.counts.persons).toBe(26);
    await restoreBackup(parsed);

    expect(await snapshot()).toEqual(before);
    expect(new Uint8Array((await loadPhotoData(photo.id, 'full'))!.data)).toEqual(photoBefore);
    expect(await getSettings()).toMatchObject({ autoLockMinutes: 15, challengeBasis: 'all' });
  });

  it('rejects wrong passwords, damaged files and foreign files', async () => {
    await loadDemoData();
    const { bytes } = await createBackup(BACKUP_PASSWORD);
    await expect(openBackup(bytes, 'Falsches-Passwort-1234')).rejects.toMatchObject({ reason: 'password' });

    const damaged = bytes.slice();
    damaged[damaged.length - 10]! ^= 0xff;
    await expect(openBackup(damaged, BACKUP_PASSWORD)).rejects.toMatchObject({ reason: 'corrupt' });

    await expect(openBackup(bytes.slice(0, bytes.length - 100), BACKUP_PASSWORD)).rejects.toBeInstanceOf(BackupError);
    await expect(openBackup(utf8Encode('{"hallo":1}'), BACKUP_PASSWORD)).rejects.toMatchObject({ reason: 'format' });
  });

  it('refuses backups from a newer schema version', async () => {
    const { bytes } = await createBackup(BACKUP_PASSWORD);
    const text = new TextDecoder('latin1').decode(bytes);
    const patched = new Uint8Array([...text.replace('"schemaVersion":1', '"schemaVersion":9')].map((c) => c.charCodeAt(0)));
    await expect(openBackup(patched, BACKUP_PASSWORD)).rejects.toMatchObject({ reason: 'newer' });
  });

  it('requires a strong backup password', async () => {
    await expect(createBackup('kurz')).rejects.toMatchObject({ reason: 'invalid' });
  });

  it('restores into an encrypted vault and keeps the device security settings', async () => {
    await loadDemoData();
    const { bytes } = await createBackup(BACKUP_PASSWORD);
    await deleteAllData();
    await initVault();
    await setupProtection('482915', 'Geraete-Passwort-Lang-1');
    await restoreBackup(await openBackup(bytes, BACKUP_PASSWORD));
    expect(await countUnencrypted()).toBe(0);
    lockVault();
    await initVault();
    await unlock('pin', '482915');
    expect((await snapshot()).persons).toHaveLength(26);
  });
});
