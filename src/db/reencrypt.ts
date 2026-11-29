import { db } from './database';
import { aadFor, type EncodedBinary, type EncodedPayload, type PayloadCodec } from '@/security/codec';
import type { TableName } from './schema';

const CHUNK = 40;

/** Tables and fields that carry encodable content (see ARCHITECTURE.md → Datenbank). */
const PAYLOAD_TABLES = ['projects', 'persons', 'memberships', 'experiences', 'templates'] as const;

export interface ReencryptProgress {
  done: number;
  total: number;
}

async function countAll(): Promise<number> {
  const counts = await Promise.all([...PAYLOAD_TABLES, 'photos', 'photoBlobs'].map((t) => db.table(t).count()));
  return counts.reduce((a, b) => a + b, 0);
}

async function processTable<T extends { id: string }>(
  table: TableName,
  transform: (record: T) => Promise<T | null>,
  onRecord: () => void,
): Promise<void> {
  const keys = (await db.table(table).toCollection().primaryKeys()) as string[];
  for (let i = 0; i < keys.length; i += CHUNK) {
    const records = (await db.table(table).bulkGet(keys.slice(i, i + CHUNK))) as (T | undefined)[];
    const updated: T[] = [];
    for (const record of records) {
      onRecord();
      if (!record) continue;
      const next = await transform(record);
      if (next) updated.push(next);
    }
    // Crypto happened above – the write itself is a plain, short transaction.
    if (updated.length) await db.table(table).bulkPut(updated);
  }
}

/**
 * Encrypts every still unencrypted payload with the given (encrypting) codec.
 * Idempotent and resumable: already encrypted payloads are skipped, so an interrupted run
 * simply continues next time. Records stay readable at every point in time.
 */
export async function encryptAllRecords(codec: PayloadCodec, onProgress?: (p: ReencryptProgress) => void): Promise<void> {
  if (!codec.encrypting) throw new Error('Codec without key');
  const total = await countAll();
  let done = 0;
  const tick = () => onProgress?.({ done: ++done, total });

  for (const table of PAYLOAD_TABLES) {
    await processTable<{ id: string; payload: EncodedPayload }>(
      table,
      async (record) => {
        if (record.payload.enc !== 'none') return null;
        return { ...record, payload: await codec.encode(record.payload.data, aadFor(table, record.id)) };
      },
      tick,
    );
  }
  await processTable<{ id: string; payload: EncodedPayload; thumbnail: EncodedBinary }>(
    'photos',
    async (record) => {
      if (record.payload.enc !== 'none' && record.thumbnail.enc !== 'none') return null;
      return {
        ...record,
        payload: record.payload.enc === 'none' ? await codec.encode(record.payload.data, aadFor('photos', record.id)) : record.payload,
        thumbnail:
          record.thumbnail.enc === 'none' ? await codec.encodeBinary(record.thumbnail.data, aadFor('photos.thumbnail', record.id)) : record.thumbnail,
      };
    },
    tick,
  );
  await processTable<{ id: string; data: EncodedBinary }>(
    'photoBlobs',
    async (record) => (record.data.enc !== 'none' ? null : { ...record, data: await codec.encodeBinary(record.data.data, aadFor('photoBlobs', record.id)) }),
    tick,
  );
}

/** Counts payloads that are still stored without encryption (0 once migration is complete). */
export async function countUnencrypted(): Promise<number> {
  let count = 0;
  for (const table of PAYLOAD_TABLES) {
    count += await db.table(table).filter((r: { payload: EncodedPayload }) => r.payload.enc === 'none').count();
  }
  count += await db.photos.filter((r) => r.payload.enc === 'none' || r.thumbnail.enc === 'none').count();
  count += await db.photoBlobs.filter((r) => r.data.enc === 'none').count();
  return count;
}
