/**
 * Encrypted full backup (see SECURITY.md → Backups).
 *
 * File layout (".mymemories"):
 *   "MYMEMBAK" (8 bytes) | header length (uint32 BE) | header JSON (UTF-8) | AES-GCM ciphertext
 *
 * The header is not secret but authenticated (it is the AAD of the encryption). It contains the
 * format version, schema version, KDF parameters, IV and a SHA-256 of the ciphertext, so a damaged
 * file can be told apart from a wrong password. The plaintext is a self-contained archive with all
 * decrypted records; restoring re-encrypts them with the key of the target device.
 */
import { db } from '@/db/database';
import { CURRENT_SCHEMA_VERSION } from '@/db/migrations';
import { TABLES, type ExperiencePersonRecord, type MetaRecord, type PhotoRecord, type TableName } from '@/db/schema';
import { getSettings, updateSettings } from '@/db/repositories/meta';
import { aadFor, getCodec, type EncodedBinary, type EncodedPayload } from '@/security/codec';
import { createKdfParams, decryptBytes, deriveKey, sha256, type KdfParams } from '@/security/crypto';
import { base64ToBytes, bytesToBase64, timingSafeEqual, utf8Decode, utf8Encode } from '@/security/encoding';
import { validateBackupPassword } from '@/security/passwordPolicy';
import { LOCKOUT_META_KEY, SECURITY_META_KEY } from '@/security/vault';
import { APP_VERSION } from '@/app/version';
import { toIsoDate } from '@/lib/format';

export const BACKUP_FORMAT = 'mymemories-backup' as const;
export const BACKUP_VERSION = 1;
export const BACKUP_EXTENSION = 'mymemories';
const MAGIC = utf8Encode('MYMEMBAK');
const ARCHIVE_MAGIC = utf8Encode('MMARCH01');

const PAYLOAD_TABLES = ['projects', 'persons', 'memberships', 'experiences', 'templates'] as const;
type PayloadTable = (typeof PAYLOAD_TABLES)[number];
/** Device specific meta entries that are never exported nor overwritten. */
const DEVICE_META_KEYS = new Set([SECURITY_META_KEY, LOCKOUT_META_KEY]);

export class BackupError extends Error {
  constructor(
    public readonly reason: 'format' | 'corrupt' | 'password' | 'newer' | 'invalid',
    message: string,
  ) {
    super(message);
    this.name = 'BackupError';
  }
}

interface BackupHeader {
  format: typeof BACKUP_FORMAT;
  version: number;
  createdAt: string;
  appVersion: string;
  schemaVersion: number;
  kdf: { algorithm: KdfParams['algorithm']; iterations: number; salt: string };
  iv: string;
  ciphertextSha256: string;
}

export interface BackupCounts {
  projects: number;
  persons: number;
  experiences: number;
  photos: number;
  templates: number;
}

interface ArchiveJson {
  createdAt: string;
  appVersion: string;
  schemaVersion: number;
  counts: BackupCounts;
  tables: {
    [K in PayloadTable]: { record: Record<string, unknown> & { id: string }; data: unknown }[];
  } & {
    experiencePersons: ExperiencePersonRecord[];
    photos: { record: Omit<PhotoRecord, 'payload' | 'thumbnail'>; data: unknown; thumbnail: number }[];
    photoBlobs: { id: string; blob: number }[];
    meta: MetaRecord[];
  };
  /** [offset, length] of each binary within the blob section */
  blobs: [number, number][];
}

// ---------------------------------------------------------------------------
// Binary helpers
// ---------------------------------------------------------------------------

function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function uint32(value: number): Uint8Array {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value);
  return bytes;
}

function readUint32(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset);
}

function startsWith(bytes: Uint8Array, prefix: Uint8Array): boolean {
  return bytes.length >= prefix.length && prefix.every((b, i) => bytes[i] === b);
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

/** Collects all data decrypted into a plain archive (bytes). */
export async function buildArchive(now = new Date()): Promise<{ archive: Uint8Array<ArrayBuffer>; counts: BackupCounts }> {
  const codec = getCodec();
  const blobs: Uint8Array[] = [];
  const blobIndex: [number, number][] = [];
  let blobOffset = 0;
  const addBlob = (data: ArrayBuffer) => {
    const bytes = new Uint8Array(data);
    blobs.push(bytes);
    blobIndex.push([blobOffset, bytes.length]);
    blobOffset += bytes.length;
    return blobIndex.length - 1;
  };

  const tables = {} as ArchiveJson['tables'];
  for (const table of PAYLOAD_TABLES) {
    const records = (await db.table(table).toArray()) as ({ id: string; payload: EncodedPayload } & Record<string, unknown>)[];
    tables[table] = await Promise.all(
      records.map(async ({ payload, ...record }) => ({ record, data: await codec.decode(payload, aadFor(table, record.id)) })),
    );
  }
  tables.experiencePersons = await db.experiencePersons.toArray();
  tables.photos = [];
  for (const { payload, thumbnail, ...record } of await db.photos.toArray()) {
    tables.photos.push({
      record,
      data: await codec.decode(payload, aadFor('photos', record.id)),
      thumbnail: addBlob(await codec.decodeBinary(thumbnail, aadFor('photos.thumbnail', record.id))),
    });
  }
  tables.photoBlobs = [];
  for (const record of await db.photoBlobs.toArray()) {
    tables.photoBlobs.push({ id: record.id, blob: addBlob(await codec.decodeBinary(record.data, aadFor('photoBlobs', record.id))) });
  }
  tables.meta = (await db.meta.toArray()).filter((m) => !DEVICE_META_KEYS.has(m.key));

  const counts: BackupCounts = {
    projects: tables.projects.length,
    persons: tables.persons.length,
    experiences: tables.experiences.length,
    photos: tables.photos.length,
    templates: tables.templates.length,
  };
  const json: ArchiveJson = { createdAt: now.toISOString(), appVersion: APP_VERSION, schemaVersion: CURRENT_SCHEMA_VERSION, counts, tables, blobs: blobIndex };
  const jsonBytes = utf8Encode(JSON.stringify(json));
  return { archive: concat([ARCHIVE_MAGIC, uint32(jsonBytes.length), jsonBytes, ...blobs]), counts };
}

/** Creates the encrypted backup file contents. */
export async function createBackup(password: string, now = new Date()): Promise<{ bytes: Uint8Array<ArrayBuffer>; counts: BackupCounts; fileName: string }> {
  const passwordError = validateBackupPassword(password);
  if (passwordError) throw new BackupError('invalid', passwordError);
  const { archive, counts } = await buildArchive(now);
  const kdf = createKdfParams();
  const key = await deriveKey(password, kdf);

  // The IV must be known for the header (AAD) before encrypting → encrypt with a fixed, fresh IV.
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const headerBase = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: now.toISOString(),
    appVersion: APP_VERSION,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    kdf: { algorithm: kdf.algorithm, iterations: kdf.iterations, salt: bytesToBase64(kdf.salt) },
    iv: bytesToBase64(iv),
  };
  const aad = utf8Encode(JSON.stringify(headerBase));
  const ciphertext = new Uint8Array(
    await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, archive),
  );
  const header: BackupHeader = { ...headerBase, ciphertextSha256: bytesToBase64(await sha256(ciphertext)) };
  const headerBytes = utf8Encode(JSON.stringify(header));
  return {
    bytes: concat([MAGIC, uint32(headerBytes.length), headerBytes, ciphertext]),
    counts,
    fileName: `MyMemories-Backup-${toIsoDate(now)}.${BACKUP_EXTENSION}`,
  };
}

export async function markBackupCreated(now = Date.now()): Promise<void> {
  await updateSettings({ lastBackupAt: now });
}

// ---------------------------------------------------------------------------
// Import
// ---------------------------------------------------------------------------

export interface ParsedBackup {
  header: BackupHeader;
  archive: ArchiveJson;
  blobSection: Uint8Array;
}

function parseHeader(bytes: Uint8Array): { header: BackupHeader; ciphertext: Uint8Array<ArrayBuffer> } {
  if (!startsWith(bytes, MAGIC)) throw new BackupError('format', 'Dies ist keine MyMemories-Backup-Datei.');
  const length = readUint32(bytes, MAGIC.length);
  const start = MAGIC.length + 4;
  if (length <= 0 || start + length > bytes.length) throw new BackupError('corrupt', 'Die Backup-Datei ist beschädigt.');
  let header: BackupHeader;
  try {
    header = JSON.parse(utf8Decode(bytes.subarray(start, start + length))) as BackupHeader;
  } catch {
    throw new BackupError('corrupt', 'Die Backup-Datei ist beschädigt.');
  }
  if (header?.format !== BACKUP_FORMAT) throw new BackupError('format', 'Dies ist keine MyMemories-Backup-Datei.');
  const valid =
    typeof header.version === 'number' &&
    typeof header.schemaVersion === 'number' &&
    header.kdf?.algorithm === 'PBKDF2-SHA256' &&
    Number.isInteger(header.kdf.iterations) &&
    // Upper bound protects against files that would freeze the device.
    header.kdf.iterations >= 1_000 &&
    header.kdf.iterations <= 5_000_000 &&
    typeof header.kdf.salt === 'string' &&
    typeof header.iv === 'string' &&
    typeof header.ciphertextSha256 === 'string';
  if (!valid) throw new BackupError('corrupt', 'Die Backup-Datei ist beschädigt.');
  if (header.version > BACKUP_VERSION || header.schemaVersion > CURRENT_SCHEMA_VERSION) {
    throw new BackupError('newer', 'Das Backup stammt aus einer neueren App-Version. Bitte aktualisiere die App zuerst.');
  }
  return { header, ciphertext: bytes.slice(start + length) };
}

/** Reads only the unencrypted header (date, versions) – no password needed. */
export function readBackupHeader(bytes: Uint8Array): BackupHeader {
  return parseHeader(bytes).header;
}

/** Verifies integrity, decrypts and validates a backup. Throws BackupError with a German message. */
export async function openBackup(bytes: Uint8Array, password: string): Promise<ParsedBackup> {
  const { header, ciphertext } = parseHeader(bytes);
  if (!timingSafeEqual(await sha256(ciphertext), base64ToBytes(header.ciphertextSha256))) {
    throw new BackupError('corrupt', 'Die Backup-Datei ist beschädigt oder unvollständig (Prüfsumme stimmt nicht).');
  }
  const { ciphertextSha256: _sum, ...headerBase } = header;
  const kdf: KdfParams = { algorithm: header.kdf.algorithm, iterations: header.kdf.iterations, salt: base64ToBytes(header.kdf.salt) };
  let plain: Uint8Array;
  try {
    const key = await deriveKey(password, kdf);
    plain = new Uint8Array(await decryptBytes(key, { iv: base64ToBytes(header.iv), ciphertext: ciphertext.buffer }, utf8Encode(JSON.stringify(headerBase))));
  } catch {
    throw new BackupError('password', 'Das Passwort ist falsch.');
  }
  if (!startsWith(plain, ARCHIVE_MAGIC)) throw new BackupError('corrupt', 'Der Inhalt des Backups ist ungültig.');
  const jsonLength = readUint32(plain, ARCHIVE_MAGIC.length);
  const jsonStart = ARCHIVE_MAGIC.length + 4;
  let archive: ArchiveJson;
  try {
    archive = JSON.parse(utf8Decode(plain.subarray(jsonStart, jsonStart + jsonLength))) as ArchiveJson;
  } catch {
    throw new BackupError('corrupt', 'Der Inhalt des Backups ist ungültig.');
  }
  const blobSection = plain.subarray(jsonStart + jsonLength);
  validateArchive(archive, blobSection.length);
  return { header, archive, blobSection };
}

function validateArchive(archive: ArchiveJson, blobBytes: number): void {
  const fail = () => {
    throw new BackupError('invalid', 'Das Backup ist unvollständig oder fehlerhaft aufgebaut.');
  };
  const t = archive?.tables;
  if (!t || !Array.isArray(archive.blobs)) fail();
  for (const name of [...PAYLOAD_TABLES, 'experiencePersons', 'photos', 'photoBlobs', 'meta'] as const) {
    if (!Array.isArray(t[name])) fail();
  }
  for (const name of PAYLOAD_TABLES) for (const r of t[name]) if (typeof r?.record?.id !== 'string' || r.data === undefined) fail();
  for (const [offset, length] of archive.blobs) if (!(offset >= 0 && length >= 0 && offset + length <= blobBytes)) fail();
  const validBlob = (i: number) => Number.isInteger(i) && i >= 0 && i < archive.blobs.length;
  for (const p of t.photos) if (typeof p.record?.id !== 'string' || !validBlob(p.thumbnail)) fail();
  for (const b of t.photoBlobs) if (typeof b.id !== 'string' || !validBlob(b.blob)) fail();
}

function blobOf(parsed: ParsedBackup, index: number): ArrayBuffer {
  const [offset, length] = parsed.archive.blobs[index]!;
  return parsed.blobSection.slice(offset, offset + length).buffer;
}

/**
 * Replaces ALL data on this device with the backup content. Records are re-encrypted with the
 * current key first; the replacement then happens in one transaction (all or nothing).
 * Device security settings (PIN/password, lockout) are kept.
 */
export async function restoreBackup(parsed: ParsedBackup): Promise<BackupCounts> {
  const codec = getCodec();
  const { tables } = parsed.archive;
  const prepared: Partial<Record<TableName, unknown[]>> = {};

  for (const table of PAYLOAD_TABLES) {
    prepared[table] = await Promise.all(
      tables[table].map(async ({ record, data }) => ({ ...record, payload: await codec.encode(data, aadFor(table, record.id)) })),
    );
  }
  prepared.experiencePersons = tables.experiencePersons;
  prepared.photos = await Promise.all(
    tables.photos.map(async ({ record, data, thumbnail }) => ({
      ...record,
      payload: await codec.encode(data, aadFor('photos', record.id)),
      thumbnail: (await codec.encodeBinary(blobOf(parsed, thumbnail), aadFor('photos.thumbnail', record.id))) as EncodedBinary,
    })),
  );
  prepared.photoBlobs = await Promise.all(
    tables.photoBlobs.map(async ({ id, blob }) => ({ id, data: await codec.encodeBinary(blobOf(parsed, blob), aadFor('photoBlobs', id)) })),
  );
  const deviceMeta = (await db.meta.toArray()).filter((m) => DEVICE_META_KEYS.has(m.key));
  prepared.meta = [...tables.meta.filter((m) => !DEVICE_META_KEYS.has(m.key)), ...deviceMeta];

  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const table of TABLES) {
      await db.table(table).clear();
      await db.table(table).bulkAdd(prepared[table] ?? []);
    }
  });
  // Keep the information when the last backup was made on this device.
  const settings = await getSettings();
  if (!settings.lastBackupAt) await updateSettings({ lastBackupAt: Date.parse(parsed.header.createdAt) });
  return parsed.archive.counts;
}

