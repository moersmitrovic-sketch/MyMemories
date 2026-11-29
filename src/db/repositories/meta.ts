import { db } from '../database';
import { DEFAULT_SETTINGS, type AppSettings } from '@/domain/types';

/**
 * Meta values are stored unencrypted and must therefore never contain personal content.
 * Allowed: settings, security parameters (salts, wrapped keys), bookkeeping ids.
 */
export const META_KEYS = {
  settings: 'settings',
  demoData: 'demoData',
  installedAt: 'installedAt',
} as const;

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined;
}

export async function setMeta<T>(key: string, value: T): Promise<void> {
  await db.meta.put({ key, value });
}

export async function getSettings(): Promise<AppSettings> {
  const stored = await getMeta<Partial<AppSettings>>(META_KEYS.settings);
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    imageCompression: { ...DEFAULT_SETTINGS.imageCompression, ...stored?.imageCompression },
  };
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const next = { ...(await getSettings()), ...patch };
  await setMeta(META_KEYS.settings, next);
  return next;
}
