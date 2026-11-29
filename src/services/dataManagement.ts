import { db } from '@/db/database';
import { CURRENT_SCHEMA_VERSION } from '@/db/migrations';
import { TABLES } from '@/db/schema';
import { resetVault } from '@/security/vault';

/** Irreversibly deletes all local data of the app (database tables and caches). */
export async function deleteAllData(): Promise<void> {
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    await Promise.all(TABLES.map((t) => db.table(t).clear()));
  });
  // Security configuration lived in the meta table – the app is unprotected again.
  resetVault();
  try {
    localStorage.removeItem('mm.theme');
  } catch {
    /* ignore */
  }
}

export interface DatabaseInfo {
  schemaVersion: number;
  tables: { name: string; count: number }[];
}

export async function getDatabaseInfo(): Promise<DatabaseInfo> {
  const tables = await Promise.all(TABLES.map(async (name) => ({ name, count: await db.table(name).count() })));
  return { schemaVersion: CURRENT_SCHEMA_VERSION, tables };
}

export interface StorageInfo {
  usage: number | null;
  quota: number | null;
  persisted: boolean | null;
}

export async function getStorageInfo(): Promise<StorageInfo> {
  try {
    const estimate = await navigator.storage?.estimate?.();
    const persisted = (await navigator.storage?.persisted?.()) ?? null;
    return { usage: estimate?.usage ?? null, quota: estimate?.quota ?? null, persisted };
  } catch {
    return { usage: null, quota: null, persisted: null };
  }
}
